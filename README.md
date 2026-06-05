# Direct JSON ↔ Raw Protobuf Editor

**Edit raw Protobuf like JSON. No schema required.**

This is a small devtool I’m building because I got tired of fighting Protobuf blobs during security testing.

A lot of APIs, especially big internal-style APIs, don’t send clean JSON. They send Protobuf, and a lot of the time it is just base64 encoded inside a request.

Decoding it is easy enough.

Editing it is the annoying part.

Usually the workflow looks like this:

```bash
echo "CgZzYXR2aWsQEA==" | base64 -d | protoc --decode_raw
```

Then you get something like:

```txt
1: "satvik"
2: 16
```

That is useful, but what if you want to change `2: 16` to `2: 17` and send it back?

Now you need to write some random Python script, use a protobuf library, figure out the field types, re-encode everything, and hope it still works.

That felt stupid for changing one field.

So I made this.

---

## What is this?

Direct JSON ↔ Raw Protobuf Editor is basically an editable version of `protoc --decode_raw`.

You paste a raw Protobuf payload, usually base64 or hex, and it shows you a JSON-like view using field numbers.

For example:

```json
{
  "1": "satvik",
  "2": 16,
  "3": true,
  "4": {
    "1": "nested-value"
  }
}
```

Then you can edit the JSON, and the app gives you the updated Protobuf output back.

No `.proto` file needed.

---

## Why?

Because most Protobuf tools are either too low-level, schema-first, or just not made for quick hacking/testing workflows.

When I’m testing APIs, I usually don’t have the original `.proto` file. I just have the request body.

I wanted something where I could:

1. Paste a base64 Protobuf blob
2. See the decoded fields
3. Change one value
4. Copy the new base64 output
5. Send it back in the request

That’s it.

No scripts.
No boilerplate.
No fighting random libraries.

---

## Features

* Decode raw Protobuf without a schema
* Paste input as base64 or hex
* Show decoded data as editable JSON
* Use numeric field IDs like `"1"`, `"2"`, `"3"`
* Edit values directly
* Re-encode back into Protobuf
* Copy output as base64 or hex
* Handle nested messages
* Handle repeated fields
* Load sample payloads
* Format and clear JSON
* Optional schema support later

---

## Why numeric fields?

Raw Protobuf does not store field names.

So without a `.proto` file, the tool cannot know that field `1` means `username` or field `2` means `age`.

That is why the editor shows fields like this:

```json
{
  "1": "satvik",
  "2": 16
}
```

instead of this:

```json
{
  "username": "satvik",
  "age": 16
}
```

If schema support is added later, then the app can show real field names. But the main goal is to work even when you have no schema.

---

## Important: Protobuf is ambiguous

Raw Protobuf without a schema is weird.

A field can be decoded, but its real meaning is not always obvious.

For example:

* A number could be an integer, boolean, enum, or timestamp
* A string-like field could also be raw bytes
* A length-delimited field could be a nested message
* A repeated field may be packed or unpacked
* Field names are completely missing

So this tool does not pretend to magically know everything.

The goal is to make raw Protobuf easier to inspect and edit, while still showing that some fields may need manual guessing.

---

## Planned stuff

Some things I want to add:

* Field inspector
* Wire type badges
* Manual type override
* Better support for packed repeated fields
* Optional `.proto` upload
* Schema-enhanced decoding
* Export as Python bytes
* Export as JavaScript `Uint8Array`
* Export as cURL body
* Upload/download binary files
* Better error messages for broken payloads

---

## Tech stack

Built with:

* Next.js / React
* TypeScript
* Tailwind CSS
* Monaco Editor
* Custom raw Protobuf parser/writer
* Maybe `protobufjs` later for optional schema mode

---

## Running locally

Clone the repo:

```bash
git clone https://github.com/satvikhardat/direct-json-protobuf-editor.git
cd direct-json-protobuf-editor
```

Install dependencies:

```bash
npm install
```

Run the dev server:

```bash
npm run dev
```

Open:

```txt
http://localhost:3000
```

---

## Who is this for?

This is mainly for:

* Bug bounty hunters
* Ethical hackers
* Reverse engineers
* API testers
* Mobile app testers
* Backend developers debugging Protobuf APIs
* Anyone who has ever said, “bro I just want to edit one Protobuf field”

---

## Goal

Make this workflow:

```txt
base64 protobuf blob → readable fields → edit JSON → new protobuf blob
```

as fast as possible.

No schema required.

No random scripts.

Just paste, edit, copy, test.

---

Built by [@satvikhardat](https://github.com/satvikhardat)
