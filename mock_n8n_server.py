import http.server
import json

class WebhookHandler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        # Read the POST request body
        content_length = int(self.headers['Content-Length'])
        post_data = self.rfile.read(content_length)
        data = json.loads(post_data)
        
        # Write to our output file so we can view it
        with open('n8n_mail_output.json', 'w') as f:
            json.dump(data, f, indent=4)
            
        print("\n--- [n8n Webhook] Received the following Payload for Gmail ---")
        print(json.dumps(data, indent=4))
        print("--------------------------------------------------------------")
        
        # Respond back with success
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.end_headers()
        self.wfile.write(b'{"status":"success"}')
        
    def log_message(self, format, *args):
        # Suppress default HTTP logging to keep console clean
        pass

if __name__ == '__main__':
    server = http.server.HTTPServer(('localhost', 5000), WebhookHandler)
    print("Mock n8n Webhook Listener starting on port 5000...")
    # Process exactly one webhook request and then close
    server.handle_request()
