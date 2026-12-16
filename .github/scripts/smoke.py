"""Exercise the disposable CI stack through the same HTTP origin as React."""
import json
import secrets
from http.cookiejar import CookieJar
from urllib.parse import unquote
from urllib.request import build_opener, HTTPCookieProcessor, Request

origin = "http://localhost:8080"
cookies = CookieJar()
client = build_opener(HTTPCookieProcessor(cookies))


def request(path, data=None, expected=200):
    headers = {"Origin": origin, "Accept": "application/json"}
    body = None
    if data is not None:
        token = next(c.value for c in cookies if c.name == "XSRF-TOKEN")
        headers.update({"X-XSRF-TOKEN": unquote(token), "Content-Type": "application/json"})
        body = json.dumps(data).encode()
    with client.open(Request(origin + path, body, headers), timeout=10) as response:
        assert response.status == expected, (path, response.status)
        return response.read()


for page in ["/login", "/register", "/map"]:
    assert b'id="root"' in request(page), page

request("/up")
request("/sanctum/csrf-cookie", expected=204)
password = secrets.token_hex(16)
email = f"ci-{secrets.token_hex(6)}@example.org"
request("/register", {"name": "CI", "email": email, "password": password,
                      "password_confirmation": password}, expected=204)
assert json.loads(request("/api/user"))["email"] == email
request("/api/collections", {"title": "CI collection"}, expected=201)
assert any(row["title"] == "CI collection" for row in json.loads(request("/api/collections")))
request("/logout", {}, expected=204)
request("/sanctum/csrf-cookie", expected=204)
request("/login", {"email": email, "password": password}, expected=204)
assert json.loads(request("/api/user"))["email"] == email
print("React routes, Laravel sessions and MySQL collection write/read passed.")
