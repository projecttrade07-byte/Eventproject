
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Create an isolated temporary database for this test run
const testDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'event-ci-')
);

process.env.DB_PATH = path.join(testDirectory, 'events.test.db');

const { app, db, initializeDatabase } = require('../server');

let server;
let baseUrl;

before(async () => {
  await initializeDatabase();

  server = app.listen(0);
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  fs.rmSync(testDirectory, { recursive: true, force: true });
});

test('Event API integration tests', async () => {
  // 1. Missing fields should return 400
  const invalidResponse = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Incomplete Event' })
  });

  assert.equal(invalidResponse.status, 400);

  // 2. Insert a valid event
  const createResponse = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'CI Test Event',
      date: '2026-12-15',
      time: '18:00',
      details: 'Created automatically by CI test'
    })
  });

  assert.equal(createResponse.status, 201);

  const createdEvent = await createResponse.json();

  assert.equal(createdEvent.title, 'CI Test Event');
  assert.ok(createdEvent.id);

  // 3. Retrieve events and verify the inserted event exists
  const listResponse = await fetch(`${baseUrl}/api/events`);

  assert.equal(listResponse.status, 200);

  const events = await listResponse.json();

  const savedEvent = events.find(
    (event) => event.id === createdEvent.id
  );

  assert.ok(savedEvent, 'Inserted event should exist in the database');
  assert.equal(savedEvent.title, 'CI Test Event');

  console.log('All Event API tests passed!');
});
