# Text and Structured Data Conversion Integration Test

# 1. Create a Markdown fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Hello **World**`

HTTP/1.1 201

[Captures]
markdown_url: header "Location"

# 2. Convert Markdown to HTML.
GET {{markdown_url}}
Accept: text/html
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/html"
body contains "<strong>World</strong>"
header "Vary" contains "Accept"

# 3. Convert Markdown to plain text.
GET {{markdown_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "Hello World"

# 4. Verify that the original Markdown is unchanged.
GET {{markdown_url}}
Accept: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Hello **World**"

# 5. Create an HTML fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/html
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`<p>Hello <strong>World</strong></p>`

HTTP/1.1 201

[Captures]
html_url: header "Location"

# 6. Convert HTML to plain text.
GET {{html_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "Hello World"

# 7. Create a CSV fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/csv
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`name,age\nAlan,22`

HTTP/1.1 201

[Captures]
csv_url: header "Location"

# 8. Convert CSV to JSON.
GET {{csv_url}}
Accept: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "application/json"
jsonpath "$[0].name" == "Alan"
jsonpath "$[0].age" == "22"

# 9. Convert CSV to plain text.
GET {{csv_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "name,age\nAlan,22"

# 10. Create a JSON fragment.
POST http://localhost:8080/v1/fragments
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`{"name":"Alan","active":true}`

HTTP/1.1 201

[Captures]
json_url: header "Location"

# 11. Convert JSON to YAML.
GET {{json_url}}
Accept: application/yaml
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "application/yaml"
body contains "name: Alan"
body contains "active: true"

# 12. Convert JSON to plain text.
GET {{json_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "{\"name\":\"Alan\",\"active\":true}"

# 13. Create a YAML fragment.
POST http://localhost:8080/v1/fragments
Content-Type: application/yaml
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`name: Alan\nactive: true\n`

HTTP/1.1 201

[Captures]
yaml_url: header "Location"

# 14. Convert YAML to plain text.
GET {{yaml_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "name: Alan\nactive: true\n"

# 15. Reject an unsupported conversion.
GET {{yaml_url}}
Accept: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

# 16-20. Delete test fragments.
DELETE {{markdown_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

DELETE {{html_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

DELETE {{csv_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

DELETE {{json_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

DELETE {{yaml_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204
