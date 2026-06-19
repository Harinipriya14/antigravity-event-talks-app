import os
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
import json
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "feed_cache.json"

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse the raw bytes to handle encoding correctly
        root = ET.fromstring(response.content)
        
        # Atom feed namespace
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        
        entries_data = []
        
        for entry in root.findall("atom:entry", ns):
            # Parse Date
            title_elem = entry.find("atom:title", ns)
            date_str = title_elem.text if title_elem is not None else "Unknown Date"
            
            # Parse Link
            link_elem = entry.find("atom:link[@rel='alternate']", ns)
            if link_elem is None:
                link_elem = entry.find("atom:link", ns)
            link_href = link_elem.get("href") if link_elem is not None else "https://cloud.google.com/bigquery/docs/release-notes"
            
            # Parse ID
            id_elem = entry.find("atom:id", ns)
            entry_id = id_elem.text if id_elem is not None else ""
            
            # Parse Content HTML
            content_elem = entry.find("atom:content", ns)
            if content_elem is None or not content_elem.text:
                continue
                
            content_html = content_elem.text
            
            # Use BeautifulSoup to split content by h3 tags (each category of update)
            soup = BeautifulSoup(content_html, 'html.parser')
            h3_tags = soup.find_all('h3')
            
            if not h3_tags:
                # Fallback if no h3 tags exist (treat whole content as one update)
                text_content = soup.get_text().strip()
                entries_data.append({
                    "id": f"{entry_id}_0",
                    "date": date_str,
                    "type": "General",
                    "content": content_html,
                    "text": text_content,
                    "link": link_href
                })
            else:
                for idx, h3 in enumerate(h3_tags):
                    update_type = h3.get_text().strip()
                    
                    # Gather all subsequent elements until the next h3 tag
                    sibling_htmls = []
                    curr = h3.next_sibling
                    while curr and curr.name != 'h3':
                        sibling_htmls.append(str(curr))
                        curr = curr.next_sibling
                    
                    sub_content_html = "".join(sibling_htmls).strip()
                    sub_soup = BeautifulSoup(sub_content_html, 'html.parser')
                    sub_text = sub_soup.get_text().strip()
                    
                    # Generate a unique ID for this update item
                    sub_id = f"{entry_id}_{idx}"
                    
                    entries_data.append({
                        "id": sub_id,
                        "date": date_str,
                        "type": update_type,
                        "content": sub_content_html,
                        "text": sub_text,
                        "link": link_href
                    })
                    
        # Cache the results
        cache_data = {
            "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "notes": entries_data
        }
        
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache_data, f, ensure_ascii=False, indent=2)
            
        return cache_data
    except Exception as e:
        print(f"Error fetching/parsing feed: {e}")
        # Try loading from cache if feed fetch fails
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as cache_err:
                print(f"Error reading cache: {cache_err}")
        return {"last_updated": None, "notes": [], "error": str(e)}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or not os.path.exists(CACHE_FILE):
        data = fetch_and_parse_feed()
    else:
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            data = fetch_and_parse_feed()
            
    return jsonify(data)

if __name__ == '__main__':
    # Bind to localhost
    app.run(debug=True, host='127.0.0.1', port=5000)
