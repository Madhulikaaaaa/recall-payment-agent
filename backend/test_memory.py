"""Save one memory to Hindsight and read it back."""
import os
import sys

from dotenv import load_dotenv
from hindsight_client import Hindsight

load_dotenv()

url = os.getenv("HINDSIGHT_URL")
key = os.getenv("HINDSIGHT_API_KEY")
if not url or not key:
    sys.exit("Set HINDSIGHT_URL and HINDSIGHT_API_KEY in backend/.env")

client = Hindsight(base_url=url, api_key=key)
try:
    client.retain(bank_id="recall-test", content="Ramesh promised to pay on Friday.")
    response = client.recall(bank_id="recall-test", query="What did Ramesh promise?")
    if not response.results:
        sys.exit("Saved, but nothing came back. Wait a few seconds and run again.")
    for result in response.results:
        print("-", result.text)
finally:
    client.close()
