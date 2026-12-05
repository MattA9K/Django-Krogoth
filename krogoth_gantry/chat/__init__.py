"""
Krogoth Chat: a general lobby and direct messages between registered users.

    api.py        REST API under /krogoth_gantry/chat/ (history, sending, users)
    realtime.py   Redis pub/sub channels, presence and websocket tickets
    websocket.py  the websocket server at /ws/chat/ (docker/app/wsserver_uwsgi.ini)

Messages are sent with the REST API, which checks and stores them and then
publishes them to Redis. The websocket only pushes events to the browser:
new messages, who is typing and who is online.
"""
