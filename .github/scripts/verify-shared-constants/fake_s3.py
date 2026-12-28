# 検証用。空のバケットのふりをする
import http.server
import re

LIST = b'<?xml version="1.0" encoding="UTF-8"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>x</Name><Prefix></Prefix><KeyCount>0</KeyCount><MaxKeys>1000</MaxKeys><IsTruncated>false</IsTruncated></ListBucketResult>'
MISSING = b'<?xml version="1.0" encoding="UTF-8"?><Error><Code>NoSuchKey</Code><Message>missing</Message></Error>'


class Handler(http.server.BaseHTTPRequestHandler):
    def answer(self):
        user = re.search(r"Credential=([^/]+)/", self.headers.get("Authorization", ""))
        print(self.command, self.path, user.group(1) if user else "-", flush=True)
        found = "list-type=2" in self.path
        body = LIST if found else MISSING
        self.send_response(200 if found else 404)
        self.send_header("Content-Type", "application/xml")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    do_GET = do_HEAD = answer

    def log_message(self, *args):
        pass


http.server.ThreadingHTTPServer(("127.0.0.1", 9000), Handler).serve_forever()
