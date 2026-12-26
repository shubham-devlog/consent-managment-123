import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import Login from './Login';

global.IS_REACT_ACT_ENVIRONMENT = true;

let root, container, reply;

const mount = () => {
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  act(() => root.render(
    <React.StrictMode><MemoryRouter><AuthProvider><Login /></AuthProvider></MemoryRouter></React.StrictMode>
  ));
};
const unmount = () => { act(() => root.unmount()); container.remove(); };

beforeEach(() => {
  reply = { ok: true, body: { token: 't', name: 'Test' } };
  global.fetch = jest.fn(async () => ({ ok: reply.ok, json: async () => reply.body }));
  mount();
});
afterEach(() => { unmount(); document.body.innerHTML = ''; localStorage.clear(); });

// Same as the widget: updates the hidden input under parent, or adds it.
const addInput = (id, parent = document.body) => {
  let input = parent.querySelector('input[name="da-transaction-id"]');
  if (!input) {
    input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'da-transaction-id';
    parent.appendChild(input);
  }
  input.value = id;
};
const capture = (detail, target = window) =>
  act(() => { target.dispatchEvent(new CustomEvent('da:consent:captured', { detail })); });
const form = () => container.querySelector('form');
const fill = () => form().querySelectorAll('input[id]').forEach(input => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
    .set.call(input, input.type === 'email' ? 'test@example.com' : 'test-value');
  input.dispatchEvent(new Event('input', { bubbles: true }));
}));
const switchForm = () => act(() => { container.querySelector('.auth-switch button').click(); });
const submit = async () => {
  fill();
  await act(async () => { form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  const [url, options] = global.fetch.mock.calls.at(-1);
  return { url, body: JSON.parse(options.body) };
};

test('hidden input in document.body', async () => {
  addInput('body-1');
  const { url, body } = await submit();
  expect(url).toMatch(/\/api\/auth\/login$/);
  expect(body.transactionId).toBe('body-1');
});

test('hidden input inside the form is used before one in the body', async () => {
  addInput('form-1', form());
  addInput('form-other', document.body.appendChild(document.createElement('div')));
  expect((await submit()).body.transactionId).toBe('form-1');
});

test.each([['window', () => window], ['document', () => document]])('ID received only from the event on %s', async (name, target) => {
  capture({ transactionId: `event-${name}` }, target());
  expect((await submit()).body.transactionId).toBe(`event-${name}`);
});

test('an event without an ID keeps the captured ID', async () => {
  capture({ transactionId: 'event-keep' });
  capture({ source: 'silent' });
  expect((await submit()).body.transactionId).toBe('event-keep');
});

test('switching from Register to Login does not send the old ID', async () => {
  switchForm();
  addInput('register-1');
  capture({ transactionId: 'register-1' });
  switchForm();
  expect((await submit()).body).not.toHaveProperty('transactionId');
  addInput('login-1');
  capture({ transactionId: 'login-1' });
  expect((await submit()).body.transactionId).toBe('login-1');
});

test('no consent given: no ID is sent', async () => {
  expect((await submit()).body).not.toHaveProperty('transactionId');
});

test('a registered ID is not sent for login after the page is opened again', async () => {
  switchForm();
  addInput('register-2');
  capture({ transactionId: 'register-2' });
  const { url, body } = await submit();
  expect(url).toMatch(/\/api\/auth\/register$/);
  expect(body.transactionId).toBe('register-2');
  unmount();
  mount();
  expect((await submit()).body).not.toHaveProperty('transactionId');
});

test('a rejected submit can send the same ID again and shows the error', async () => {
  capture({ transactionId: 'retry-1' });
  reply = { ok: false, body: { message: 'Invalid email or password' } };
  await submit();
  expect(container.textContent).toContain('Invalid email or password');
  expect((await submit()).body.transactionId).toBe('retry-1');
});

test('listeners are removed on unmount', () => {
  const spies = [window, document].map(target => jest.spyOn(target, 'removeEventListener'));
  unmount();
  spies.forEach(spy => {
    expect(spy).toHaveBeenCalledWith('da:consent:captured', expect.any(Function));
    spy.mockRestore();
  });
  mount();
});
