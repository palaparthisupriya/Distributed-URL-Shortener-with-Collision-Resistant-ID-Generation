import requests
import time

BASE_URL = "http://localhost/api"
REDIRECT_URL = "http://localhost"

def test_shorten(strategy="hash"):
    print(f"\n--- Testing {strategy} strategy ---")
    payload = {
        "url": "https://www.google.com",
        "strategy": strategy
    }
    r = requests.post(f"{BASE_URL}/shorten", json=payload)
    print(f"Status: {r.status_code}")
    print(f"Response: {r.json()}")
    return r.json().get('short_url')

def test_redirect(short_url):
    print(f"\n--- Testing redirect for {short_url} ---")
    code = short_url.split('/')[-1]
    r = requests.get(f"{REDIRECT_URL}/{code}", allow_redirects=False)
    print(f"Status: {r.status_code}")
    print(f"Location: {r.headers.get('Location')}")
    print(f"X-Cache-Status: {r.headers.get('X-Cache-Status')}")
    return r.headers.get('X-Cache-Status')

def test_analytics(short_url):
    print(f"\n--- Testing analytics for {short_url} ---")
    code = short_url.split('/')[-1]
    # Wait for worker to process
    time.sleep(2)
    r = requests.get(f"{BASE_URL}/analytics/{code}")
    print(f"Status: {r.status_code}")
    print(f"Response: {r.json()}")

if __name__ == "__main__":
    # 1. Test Hash
    url_hash = test_shorten("hash")
    if url_hash:
        test_redirect(url_hash) # First hit (MISS)
        test_redirect(url_hash) # Second hit (HIT)
        test_analytics(url_hash)

    # 2. Test Snowflake
    url_snowflake = test_shorten("snowflake")
    if url_snowflake:
        test_redirect(url_snowflake)
        test_analytics(url_snowflake)
