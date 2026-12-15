# Image Conversion Integration Test

# 1. Create a PNG fragment.
POST http://localhost:8080/v1/fragments
Content-Type: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1
file,fixtures/test.png;

HTTP/1.1 201

[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
size: jsonpath "$.fragment.size"
updated: jsonpath "$.fragment.updated"

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" > 0

# 2. Retrieve the original PNG image.
GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/png
file,fixtures/test.png;

# 3. Convert PNG to JPEG.
GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/jpeg

[Asserts]
bytes startsWith hex,ffd8ff;
header "Vary" contains "Accept"

# 4. Convert PNG to WebP.
GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/webp

[Asserts]
bytes startsWith hex,52494646;

# 5. Convert PNG to AVIF.
GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/avif

[Asserts]
bytes contains hex,6674797061766966;

# 6. Convert PNG to GIF.
GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/gif

[Asserts]
bytes startsWith hex,47494638;

# 7. Request any supported image representation.
GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/png
file,fixtures/test.png;

# 8. Reject unsupported image conversions.
GET {{url}}
Accept: image/svg+xml
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 406

# 9. Reject image to text conversion.
GET {{url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

[Asserts]
jsonpath "$.error.code" == 406

# 10. Verify that conversions did not change the metadata.
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.fragment.id" == "{{id}}"
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" == {{size}}
jsonpath "$.fragment.updated" == "{{updated}}"

# 11. Verify that the original PNG is unchanged.
GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/png
file,fixtures/test.png;

# 12. Delete the image fragment.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

# 13. Verify that the deleted image cannot be retrieved.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404
