import fs from 'fs';
import path from 'path';

const source = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');

test('the retired dashboard showcase route is not registered', () => {
  expect(source('App.js')).not.toContain('path="/demo"');
});

test('authentication screens do not expose a dashboard showcase link', () => {
  expect(source('layouts/AuthScreen.jsx')).not.toContain('to="/demo"');
});
