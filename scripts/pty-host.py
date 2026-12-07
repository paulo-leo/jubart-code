"""PTY relay for POSIX desktop hosts without the optional node-pty binary."""
import base64
import fcntl
import json
import os
import pty
import selectors
import signal
import struct
import sys
import termios

pid, fd = pty.fork()
if pid == 0:
    os.execvpe(sys.argv[1], sys.argv[1:], os.environ)

def resize(cols, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))

def send(payload):
    print(json.dumps(payload, ensure_ascii=True), flush=True)

resize(100, 28)
sel = selectors.DefaultSelector()
sel.register(fd, selectors.EVENT_READ, "pty")
sel.register(sys.stdin.fileno(), selectors.EVENT_READ, "input")
pending = b""
def stop(*_):
    try:
        os.kill(pid, signal.SIGHUP)
    except ProcessLookupError:
        pass
    raise SystemExit(0)
signal.signal(signal.SIGTERM, stop)
try:
    while True:
        for key, _ in sel.select():
            if key.data == "pty":
                try:
                    data = os.read(fd, 65536)
                except OSError:
                    data = b""
                if not data:
                    _, status = os.waitpid(pid, 0)
                    send({"exitCode": os.waitstatus_to_exitcode(status)})
                    raise SystemExit(0)
                send({"data": base64.b64encode(data).decode("ascii")})
            else:
                chunk = os.read(sys.stdin.fileno(), 65536)
                if not chunk:
                    stop()
                pending += chunk
                if len(pending) > 1048576:
                    stop()
                while b"\n" in pending:
                    line, pending = pending.split(b"\n", 1)
                    try:
                        msg = json.loads(line)
                        if "data" in msg:
                            os.write(fd, msg["data"].encode("utf-8"))
                        elif "cols" in msg:
                            resize(max(10, min(500, int(msg["cols"]))), max(2, min(200, int(msg["rows"]))))
                    except (ValueError, TypeError, OSError):
                        pass
finally:
    try:
        os.close(fd)
    except OSError:
        pass
