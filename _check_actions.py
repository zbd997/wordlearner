import json, sys

data = json.load(sys.stdin)
runs = data.get('workflow_runs', [])
if not runs:
    print('No runs found')
    sys.exit(0)
for run in runs:
    print(f"=== {run['name']} ===")
    print(f"  Status: {run['status']}/{run['conclusion']}")
    print(f"  Created: {run['created_at']}")
    print(f"  URL: {run['html_url']}")
    print()