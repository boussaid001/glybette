package oauth

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
)

type github struct {
	clientID     string
	clientSecret string
}

func (g *github) Name() string { return "github" }

func (g *github) AuthorizeURL(state, redirectURI string) string {
	// GitHub Apps reject OAuth scopes — permissions live on the app
	// registration, not the authorize request.
	return query("https://github.com/login/oauth/authorize", url.Values{
		"client_id":    {g.clientID},
		"redirect_uri": {redirectURI},
		"state":        {state},
	})
}

func (g *github) Exchange(ctx context.Context, code, redirectURI string) (*Profile, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		"https://github.com/login/oauth/access_token",
		strings.NewReader(url.Values{
			"client_id":     {g.clientID},
			"client_secret": {g.clientSecret},
			"code":          {code},
			"redirect_uri":  {redirectURI},
		}.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()

	var tok struct {
		AccessToken string `json:"access_token"`
		Error       string `json:"error"`
	}
	if err := json.NewDecoder(res.Body).Decode(&tok); err != nil {
		return nil, err
	}
	if tok.AccessToken == "" {
		return nil, fmt.Errorf("github token exchange failed: %s", tok.Error)
	}

	// Profile first — always available to GitHub App user tokens.
	req, err = http.NewRequestWithContext(ctx, http.MethodGet,
		"https://api.github.com/user", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+tok.AccessToken)
	req.Header.Set("Accept", "application/vnd.github+json")

	res, err = http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("github user failed: %s", res.Status)
	}

	var u struct {
		ID    int64  `json:"id"`
		Name  string `json:"name"`
		Login string `json:"login"`
		Email string `json:"email"`
	}
	if err := json.NewDecoder(res.Body).Decode(&u); err != nil {
		return nil, err
	}
	name := u.Name
	if name == "" {
		name = u.Login
	}
	email := u.Email

	// Upgrade to the verified primary email when the app holds the
	// "Email addresses" permission — otherwise /user/emails is denied.
	if email == "" {
		email = g.primaryEmail(ctx, tok.AccessToken)
	}
	if email == "" {
		return nil, fmt.Errorf("github returned no verified email")
	}
	return &Profile{
		ProviderID: fmt.Sprintf("%d", u.ID),
		Email:      email,
		Name:       name,
	}, nil
}

func (g *github) primaryEmail(ctx context.Context, token string) string {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		"https://api.github.com/user/emails", nil)
	if err != nil {
		return ""
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "application/vnd.github+json")

	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return ""
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return ""
	}

	var emails []struct {
		Email    string `json:"email"`
		Primary  bool   `json:"primary"`
		Verified bool   `json:"verified"`
	}
	if err := json.NewDecoder(res.Body).Decode(&emails); err != nil {
		return ""
	}
	for _, e := range emails {
		if e.Primary && e.Verified {
			return e.Email
		}
	}
	for _, e := range emails {
		if e.Verified {
			return e.Email
		}
	}
	return ""
}
