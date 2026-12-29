package handlers

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"

	"glybette.com/backend/internal/service"
)

// CollabHub relays document patches and presence between connected editors.
// The server is deliberately payload-agnostic: patches are opaque JSON the
// clients know how to merge — the hub only enforces access and fans out.
type CollabHub struct {
	mu    sync.RWMutex
	rooms map[string]map[*wsClient]bool
}

type wsClient struct {
	conn      *websocket.Conn
	send      chan []byte
	userID    string
	userName  string
	avatarURL string
	color     string
	docID     string
	canWrite  bool
}

func NewCollabHub() *CollabHub {
	return &CollabHub{rooms: map[string]map[*wsClient]bool{}}
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	// Same-origin in production; the dev vite proxy makes localhost:5173 same-origin too.
	CheckOrigin: func(r *http.Request) bool { return true },
}

type wsMessage struct {
	Type     string          `json:"type"`
	Patch    json.RawMessage `json:"patch,omitempty"`
	Presence json.RawMessage `json:"presence,omitempty"`
	From     *wsPeer         `json:"from,omitempty"`
	Peers    []wsPeer        `json:"peers,omitempty"`
	Peer     *wsPeer         `json:"peer,omitempty"`
	Role     string          `json:"role,omitempty"`
	Self     *wsPeer         `json:"self,omitempty"`
	Data     json.RawMessage `json:"data,omitempty"`
}

type wsPeer struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Color     string `json:"color"`
	AvatarURL string `json:"avatarUrl,omitempty"`
}

var peerColors = []string{"#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#ef4444", "#ec4899", "#3b82f6"}

// Serve upgrades the connection and joins the document room.
func (h *CollabHub) Serve(c *gin.Context, collabs *service.CollabService, userID, userName, avatarURL, docID string) {
	access, err := collabs.Access(context.Background(), docID, userID)
	if err != nil || access == "" {
		c.JSON(http.StatusForbidden, gin.H{"error": "no access to this document"})
		return
	}
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	h.mu.Lock()
	// presence identity is per-USER, not per-connection: a second tab must
	// not double-announce, and one tab closing must not erase the peer
	// while another is still live.
	alreadyPresent := false
	colorCount := 0
	for existing := range h.rooms[docID] {
		if existing.userID == userID {
			alreadyPresent = true
		}
		colorCount++
	}
	client := &wsClient{
		conn: conn, send: make(chan []byte, 64),
		userID: userID, userName: userName, avatarURL: avatarURL, docID: docID,
		color:    peerColors[colorCount%len(peerColors)],
		canWrite: access == "owner" || access == "editor",
	}
	if h.rooms[docID] == nil {
		h.rooms[docID] = map[*wsClient]bool{}
	}
	h.rooms[docID][client] = true
	h.mu.Unlock()

	// announce + roster
	if !alreadyPresent {
		h.broadcastExcept(docID, client, wsMessage{Type: "peer-join", Peer: &wsPeer{ID: userID, Name: userName, Color: client.color, AvatarURL: avatarURL}})
	}
	client.write(wsMessage{Type: "welcome", Role: access, Self: &wsPeer{ID: userID, Name: userName, Color: client.color, AvatarURL: avatarURL}, Peers: h.roster(docID, client)})

	go client.writeLoop()
	client.readLoop(h)
}

func (h *CollabHub) roster(docID string, except *wsClient) []wsPeer {
	h.mu.RLock()
	defer h.mu.RUnlock()
	var out []wsPeer
	seen := map[string]bool{}
	for c := range h.rooms[docID] {
		if c == except || seen[c.userID] {
			continue
		}
		seen[c.userID] = true
		out = append(out, wsPeer{ID: c.userID, Name: c.userName, Color: c.color, AvatarURL: c.avatarURL})
	}
	if out == nil {
		out = []wsPeer{}
	}
	return out
}

func (h *CollabHub) remove(client *wsClient) {
	h.mu.Lock()
	lastForUser := true
	if room, ok := h.rooms[client.docID]; ok {
		delete(room, client)
		for remaining := range room {
			if remaining.userID == client.userID {
				lastForUser = false
				break
			}
		}
		if len(room) == 0 {
			delete(h.rooms, client.docID)
		}
	}
	h.mu.Unlock()
	close(client.send)
	if lastForUser {
		h.broadcastExcept(client.docID, client, wsMessage{Type: "peer-leave", Peer: &wsPeer{ID: client.userID}})
	}
}

// BroadcastToDoc pushes an out-of-band event to every connected editor of a
// document — used for comment lifecycle events, which are authored over REST
// but must appear live in every open session.
func (h *CollabHub) BroadcastToDoc(docID string, msg wsMessage) {
	h.broadcastExcept(docID, nil, msg)
}

func (h *CollabHub) broadcastExcept(docID string, except *wsClient, msg wsMessage) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.rooms[docID] {
		if c == except {
			continue
		}
		select {
		case c.send <- data:
		default: // slow consumer — drop rather than block the room
		}
	}
}

func (c *wsClient) write(msg wsMessage) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case c.send <- data:
	default:
	}
}

func (c *wsClient) writeLoop() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for data := range c.send {
		c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
		if err := c.conn.WriteMessage(websocket.TextMessage, data); err != nil {
			return
		}
	}
}

func (c *wsClient) readLoop(h *CollabHub) {
	defer func() {
		h.remove(c)
		c.conn.Close()
	}()
	c.conn.SetReadLimit(1 << 20) // patches are small; 1 MiB headroom
	for {
		_, data, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		var msg wsMessage
		if err := json.Unmarshal(data, &msg); err != nil {
			continue
		}
		peer := &wsPeer{ID: c.userID, Name: c.userName, Color: c.color, AvatarURL: c.avatarURL}
		switch msg.Type {
		case "patch":
			if !c.canWrite {
				continue // viewers are read-only, enforced server-side
			}
			if len(msg.Patch) == 0 {
				continue
			}
			h.broadcastExcept(c.docID, c, wsMessage{Type: "patch", Patch: msg.Patch, From: peer})
		case "presence":
			h.broadcastExcept(c.docID, c, wsMessage{Type: "presence", Presence: msg.Presence, From: peer})
		}
	}
}

// WsHandler is the gin endpoint: validates the JWT from the query string
// (browsers can't set headers on websocket upgrades) then joins the room.
func WsHandler(hub *CollabHub, collabs *service.CollabService, parseToken func(string) (string, error), userInfo func(string) (string, string)) gin.HandlerFunc {
	return func(c *gin.Context) {
		// The HttpOnly access cookie rides the upgrade request automatically —
		// preferable to a query token, which would leak into logs. Query param
		// remains as a fallback for non-browser clients.
		token, err := c.Cookie("glybette_access")
		if err != nil || token == "" {
			token = c.Query("token")
		}
		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "missing token"})
			return
		}
		userID, err := parseToken(token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
			return
		}
		docID := c.Param("id")
		if docID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "missing document id"})
			return
		}
		name, avatar := userInfo(userID)
		if name == "" {
			name = "Guest"
		}
		log.Printf("ws join doc=%s user=%s", docID, userID)
		hub.Serve(c, collabs, userID, name, avatar, docID)
	}
}
