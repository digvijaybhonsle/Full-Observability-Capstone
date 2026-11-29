from http.server import BaseHTTPRequestHandler, HTTPServer
import json

class AlertHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/webhook":
            self.send_error(404)
            return

        length = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(length))

        print("\n========== ALERT RECEIVED ==========", flush=True)
        print(json.dumps(payload, indent=2), flush=True)
        print("====================================\n", flush=True)

        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Alert received")

    def log_message(self, format, *args):
        print(format % args, flush=True)

print("Alert receiver listening on port 8080", flush=True)
HTTPServer(("0.0.0.0", 8080), AlertHandler).serve_forever()
