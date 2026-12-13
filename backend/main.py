import json
from datetime import datetime, timezone

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

MAX_USERNAME = 24
MAX_MESSAGE = 1000


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, WebSocket] = {}

    async def connect(self, username: str, websocket: WebSocket) -> bool:
        await websocket.accept()
        if username in self.active_connections:
            await websocket.close(code=4009, reason="Это имя уже занято.")
            return False
        self.active_connections[username] = websocket
        return True

    def disconnect(self, username: str) -> None:
        del self.active_connections[username]

    async def broadcast(self, message: dict[str, str], *, exclude: str | None = None) -> None:
        for username, websocket in list(self.active_connections.items()):
            if username == exclude or self.active_connections.get(username) is not websocket:
                continue
            try:
                await websocket.send_json(message)
            except (WebSocketDisconnect, OSError):
                # The connection's handler will remove it and announce the departure.
                continue


def make_message(message_type: str, username: str, text: str) -> dict[str, str]:
    return {
        "type": message_type,
        "username": username,
        "text": text,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


app = FastAPI(title="Чат в реальном времени")
manager = ConnectionManager()


@app.websocket("/ws")
async def chat(websocket: WebSocket, username: str = "") -> None:
    username = username.strip()
    if not 1 <= len(username) <= MAX_USERNAME:
        await websocket.accept()
        await websocket.close(code=4000, reason="Введите имя длиной от 1 до 24 символов.")
        return

    if not await manager.connect(username, websocket):
        return

    try:
        await manager.broadcast(
            make_message("system", username, f"{username} входит в чат."), exclude=username
        )
        while True:
            try:
                payload = await websocket.receive_json()
            except (json.JSONDecodeError, KeyError):
                continue

            if not isinstance(payload, dict) or payload.get("type") != "message":
                continue

            text = payload.get("text")
            if not isinstance(text, str):
                continue
            text = text.strip()
            if 1 <= len(text) <= MAX_MESSAGE:
                await manager.broadcast(make_message("message", username, text))
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(username)
        await manager.broadcast(make_message("system", username, f"{username} покидает чат."))


#--port 8765