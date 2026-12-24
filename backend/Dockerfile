# Build stage
FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /bin/api ./cmd/api

# Runtime stage — minimal, non-root
FROM alpine:3.21
RUN adduser -D -u 10001 glybette && mkdir -p /data && chown glybette /data
USER glybette
WORKDIR /home/glybette
COPY --from=build /bin/api /bin/api
ENV PORT=8080 DB_PATH=/data/glybette.db APP_ENV=production
EXPOSE 8080
VOLUME ["/data"]
CMD ["/bin/api"]
