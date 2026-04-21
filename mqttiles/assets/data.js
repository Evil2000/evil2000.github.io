/* ─────────────────────────────────────────────────────────────
   Structured documentation content
   ───────────────────────────────────────────────────────────── */

const ICONS = {
  text: '<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" width="14" height="14"><path d="M3 3h10M3 3v1M13 3v1M8 4v9M6 13h4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  switch: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><rect x="1.5" y="4.5" width="13" height="7" rx="3.5" stroke="currentColor" stroke-width="1.3"/><circle cx="11" cy="8" r="2" fill="currentColor"/></svg>',
  range: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><rect x="1.5" y="6.5" width="13" height="3" rx="1.5" stroke="currentColor" stroke-width="1.3"/><rect x="1.5" y="6.5" width="8" height="3" rx="1.5" fill="currentColor" fill-opacity="0.5"/></svg>',
  multi: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><circle cx="3.5" cy="4" r="1.2" fill="currentColor"/><circle cx="3.5" cy="8" r="1.2" stroke="currentColor" stroke-width="1.2"/><circle cx="3.5" cy="12" r="1.2" stroke="currentColor" stroke-width="1.2"/><path d="M7 4h7M7 8h7M7 12h7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
  image: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" stroke-width="1.3"/><circle cx="6" cy="7" r="1.2" fill="currentColor"/><path d="M2 13l3.5-3.5 3 3L11 9l3 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  color: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M8 1.5S3 7 3 10.5a5 5 0 0 0 10 0C13 7 8 1.5 8 1.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  book: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M2.5 2.5h5a1.5 1.5 0 0 1 1.5 1.5v9a1 1 0 0 0-1-1H2.5v-9.5ZM13.5 2.5h-5A1.5 1.5 0 0 0 7 4v9a1 1 0 0 1 1-1h5.5V2.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  flow: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><circle cx="3" cy="3" r="1.5" stroke="currentColor" stroke-width="1.2"/><circle cx="8" cy="8" r="1.5" stroke="currentColor" stroke-width="1.2"/><circle cx="13" cy="13" r="1.5" stroke="currentColor" stroke-width="1.2"/><path d="M4 4l3 3M9 9l3 3" stroke="currentColor" stroke-width="1.2"/></svg>',
  api: '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M5 3L2 8l3 5M11 3l3 5-3 5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const HANDLERS = [
  { slug: 'on-receive', name: 'On Receive', letter: 'A', description: 'Fires once per incoming payload.' },
  { slug: 'on-display', name: 'On Display', letter: 'B', description: 'Fires on every repaint — roughly once a second.' },
  { slug: 'on-tap',     name: 'On Tap',     letter: 'C', description: 'Fires when the user taps the tile.' },
];

/* ───────────── Shared handler content ─────────────
   Shape: { description, extraApi: [...], example }
   A common set of API entries is injected by the builder so we don't repeat.
*/

// Common to ALL handlers
const COMMON_API = [
  {
    sig: [{t:'obj',v:'app'},{t:'.'},{t:'name',v:'publish'},{t:'('},{t:'arg',v:'topic'},{t:','},{t:'arg',v:'payload'},{t:','},{t:'arg',v:'retained'},{t:','},{t:'arg',v:'qos'},{t:')'}],
    plain: 'app.publish(topic, payload, retained, qos)',
    kind: 'method',
    desc: 'Publish a payload on a topic.',
    params: [
      ['topic',    'String',  'MQTT topic to publish to.'],
      ['payload',  'String',  'Message body.'],
      ['retained', 'Boolean', 'Whether the broker should retain this as the last known value.'],
      ['qos',      'Integer', 'Quality of service — 0, 1 or 2.'],
    ],
  },
  {
    sig: [{t:'obj',v:'app'},{t:'.'},{t:'name',v:'openUri'},{t:'('},{t:'arg',v:'uri'},{t:')'}],
    plain: 'app.openUri(uri)',
    kind: 'method',
    desc: 'Open a URI in an external app. Works with any scheme the device supports.',
    params: [
      ['uri', 'String', 'Examples: <code>http://example.com/page.html</code>, <code>tel:123</code>, <code>content://contacts/people/</code>.'],
    ],
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'data'}],
    plain: 'event.data',
    kind: 'property',
    type: 'Any',
    desc: 'Free-form storage shared across all three handlers for a tile. Persists until the app is closed — not across launches. Use it to carry state from one handler to another.',
  },
];

// On-Receive-specific
const RECEIVE_API = [
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'payload'}],
    plain: 'event.payload',
    kind: 'property',
    type: 'String',
    desc: 'The raw payload as received. Reassign it to transform the value before default processing runs.',
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'topic'}],
    plain: 'event.topic',
    kind: 'property',
    type: 'String',
    desc: 'The topic that delivered the payload.',
  },
];

// On-Display common (base — metric-specific properties added per tile)
const DISPLAY_COMMON = [
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'name'}],
    plain: 'event.name',
    kind: 'property',
    type: 'String',
    desc: 'The header text rendered at the top of the tile.',
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'blink'}],
    plain: 'event.blink',
    kind: 'property',
    type: 'Boolean',
    desc: 'When <strong>true</strong>, the tile pulses to draw attention.',
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'lastActivityString'}],
    plain: 'event.lastActivityString',
    kind: 'property',
    type: 'String',
    desc: 'The small text shown at the bottom of the tile.',
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'getLastPayload'},{t:'('},{t:')'}],
    plain: 'event.getLastPayload()',
    kind: 'method',
    type: 'String',
    desc: 'Returns the last raw payload received on this tile.',
  },
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'getSecondsSinceLastActivity'},{t:'('},{t:')'}],
    plain: 'event.getSecondsSinceLastActivity()',
    kind: 'method',
    type: 'Integer',
    desc: 'Seconds elapsed since the last payload arrived.',
  },
];

// On-Tap-specific
const TAP_API = [
  {
    sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'preventDefault'}],
    plain: 'event.preventDefault',
    kind: 'property',
    type: 'Boolean',
    desc: '<strong>false</strong> by default. Set to <strong>true</strong> to suppress the tile\'s built-in tap behaviour.',
  },
];

/* ───────────── Metric definitions ─────────────── */

const METRICS = [
  {
    id: 'text',
    num: '01',
    name: 'Text',
    icon: ICONS.text,
    blurb: 'Renders a string value. The most versatile metric — good for readings, labels, status messages, free-form output.',
    handlers: {
      'on-receive': {
        description: 'Fires when a payload lands on the subscribed topic. Transform the payload in place, or trigger side effects like publishing to another topic.',
        extraApi: [],
        example: `if (parseInt(event.payload) > 90) {
    app.publish('messages/alert', 'HOT', false, 0);
}`,
      },
      'on-display': {
        description: 'Fires whenever the tile needs to repaint. Use it to shape the rendered text and its color based on the current payload or derived state.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'text'}],
            plain: 'event.text',
            kind: 'property',
            type: 'String',
            desc: 'The main text rendered in the tile body.',
          },
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'textColor'}],
            plain: 'event.textColor',
            kind: 'property',
            type: 'String · hex',
            desc: 'Hex color for the main text, e.g. <code>"#ffffcc"</code>.',
          },
        ],
        example: `if (parseInt(event.getLastPayload()) > 90) {
    event.text = 'HOT';
    event.textColor = '#ffcccc';
} else {
    event.textColor = '#ffffff';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the tile. Set <code>event.preventDefault = true</code> if you don\'t want the tile\'s built-in tap behaviour to run afterwards.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/alert', event.data, false, 0);
}`,
      },
    },
  },

  {
    id: 'switch',
    num: '02',
    name: 'Switch',
    icon: ICONS.switch,
    blurb: 'A two-state toggle — ON or OFF. Ideal for controlling relays, lights, modes, and any binary device state.',
    handlers: {
      'on-receive': {
        description: 'Fires when a payload arrives. Useful for translating custom representations into something the switch can display, or for publishing derived messages.',
        extraApi: [],
        example: `if (event.payload == '1') {
    app.publish('messages/alert', 'ON', false, 0);
} else {
    app.publish('messages/alert', 'OFF', false, 0);
}`,
      },
      'on-display': {
        description: 'Fires whenever the tile repaints. Set the switch\'s on/off state and icon color here based on the last payload.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'on'}],
            plain: 'event.on',
            kind: 'property',
            type: 'Boolean',
            desc: 'Set to <strong>true</strong> or <strong>false</strong> to change the switch state.',
          },
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'iconColor'}],
            plain: 'event.iconColor',
            kind: 'property',
            type: 'String · hex',
            desc: 'Hex color for the switch icon, e.g. <code>"#ffffcc"</code>.',
          },
        ],
        example: `if (parseInt(event.getLastPayload()) == 1) {
    event.iconColor = '#ffcccc';
} else {
    event.iconColor = '#ffffff';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the switch. The default behaviour publishes the opposite state; set <code>event.preventDefault</code> to handle the tap yourself.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/alert', event.data, false, 0);
}`,
      },
    },
  },

  {
    id: 'range',
    num: '03',
    name: 'Range / Progress',
    icon: ICONS.range,
    blurb: 'A continuous value shown as a filled bar. Suited to temperatures, humidity, battery, signal strength — anything bounded.',
    handlers: {
      'on-receive': {
        description: 'Fires when a numeric payload arrives. Transform the value before it\'s rendered, or publish a derived message.',
        extraApi: [],
        example: `if (parseInt(event.payload) > 90) {
    app.publish('messages/alert', 'TOO HOT', false, 0);
} else {
    app.publish('messages/status', 'NORMAL', false, 0);
}`,
      },
      'on-display': {
        description: 'Fires on every repaint. Drive the progress bar color to reflect state — e.g. warm colors above a threshold.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'progressColor'}],
            plain: 'event.progressColor',
            kind: 'property',
            type: 'String · hex',
            desc: 'Hex color of the progress fill, e.g. <code>"#ffffcc"</code>.',
          },
        ],
        example: `if (parseInt(event.getLastPayload()) > 90) {
    event.progressColor = '#ffcccc';
} else {
    event.progressColor = '#ffffff';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the tile. Useful for triggering an action related to the current reading.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/status', event.data, false, 0);
}`,
      },
    },
  },

  {
    id: 'multi-choice',
    num: '04',
    name: 'Multi-choice',
    icon: ICONS.multi,
    blurb: 'A discrete set of labelled options. Great for mode selectors, scene switches, or any tile whose value belongs to a small enum.',
    handlers: {
      'on-receive': {
        description: 'Fires when a payload arrives. Transform or validate the value against your known options.',
        extraApi: [],
        example: `if (parseInt(event.payload) > 90) {
    app.publish('messages/alert', 'HOT', false, 0);
}`,
      },
      'on-display': {
        description: 'Fires on every repaint. Control the displayed text and its color depending on which option is active.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'text'}],
            plain: 'event.text',
            kind: 'property',
            type: 'String',
            desc: 'The main text rendered in the tile body.',
          },
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'textColor'}],
            plain: 'event.textColor',
            kind: 'property',
            type: 'String · hex',
            desc: 'Hex color for the main text, e.g. <code>"#ffffcc"</code>.',
          },
        ],
        example: `if (parseInt(event.getLastPayload()) > 90) {
    event.textColor = '#ffcccc';
} else {
    event.textColor = '#ffffff';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the tile. The default behaviour cycles through the options; preventDefault gives you full control.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/alert', event.data, false, 0);
}`,
      },
    },
  },

  {
    id: 'image',
    num: '05',
    name: 'Image',
    icon: ICONS.image,
    blurb: 'Renders a remote image by URL. Ideal for camera snapshots, weather glyphs, status icons, or any visual whose source depends on a value.',
    handlers: {
      'on-receive': {
        description: 'Fires only when the tile is configured for "Image URL in payload". Map raw values (e.g. <code>"rain"</code>) to actual image URLs.',
        extraApi: [],
        example: `if (parseInt(event.payload) == 'rain') {
    event.payload = 'http://example.com/rainy.png';
} else if (parseInt(event.payload) == 'sun') {
    event.payload = 'http://example.com/sunny.png';
}`,
      },
      'on-display': {
        description: 'Fires on every repaint. Choose which image to download and render based on the current state.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'url'}],
            plain: 'event.url',
            kind: 'property',
            type: 'String',
            desc: 'URL of the image to download and display.',
          },
        ],
        example: `if (event.getLastPayload() == '') {
    event.url = 'http://example.com/rainy.png';
} else {
    event.url = 'http://example.com/sunny.png';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the image. Useful for opening the full-resolution source or triggering a refresh.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/alert', event.data, false, 0);
}`,
      },
    },
  },

  {
    id: 'color',
    num: '06',
    name: 'Color',
    icon: ICONS.color,
    blurb: 'A swatch tile. Pair it with RGB bulbs, LED strips, or any device whose state is best expressed as a color.',
    handlers: {
      'on-receive': {
        description: 'Fires on payload arrival. Translate named colors or custom encodings into the hex string the tile expects.',
        extraApi: [],
        example: `if (event.payload == 'red') {
    event.payload = '#FF0000';
} else if (event.payload == 'green') {
    event.payload = '#2AFF00';
} else if (event.payload == 'blue') {
    event.payload = '#002BFF';
}`,
      },
      'on-display': {
        description: 'Fires on every repaint. Decide the displayed swatch color based on the current payload.',
        extraApi: [
          {
            sig: [{t:'obj',v:'event'},{t:'.'},{t:'name',v:'color'}],
            plain: 'event.color',
            kind: 'property',
            type: 'String · hex',
            desc: 'The tile\'s swatch color as a hex string.',
          },
        ],
        example: `if (event.getLastPayload() == 'red') {
    event.color = '#FF0000';
} else if (event.getLastPayload() == 'green') {
    event.color = '#2AFF00';
} else if (event.getLastPayload() == 'blue') {
    event.color = '#002BFF';
}`,
      },
      'on-tap': {
        description: 'Fires when the user taps the swatch. The default behaviour opens a picker; override it for custom interactions.',
        extraApi: [],
        example: `event.preventDefault = true;
if (event.data) {
    app.publish('messages/alert', event.data, false, 0);
}`,
      },
    },
  },
];

/* ───────────── Build the flat page index ─────────────── */

function buildApiForHandler(handlerSlug, metric) {
  const handler = metric.handlers[handlerSlug];
  let api = [...COMMON_API];
  if (handlerSlug === 'on-receive') api = api.concat(RECEIVE_API);
  if (handlerSlug === 'on-display') api = api.concat(DISPLAY_COMMON);
  if (handlerSlug === 'on-tap') api = api.concat(TAP_API);
  api = api.concat(handler.extraApi || []);
  return api;
}

const PAGES = {};

// Top-level pages
PAGES[''] = {
  type: 'intro',
  path: '',
  title: 'Introduction',
  kicker: '00 · Preface',
  breadcrumb: ['Manual', 'Introduction'],
  icon: ICONS.book,
};
PAGES['lifecycle'] = {
  type: 'lifecycle',
  path: 'lifecycle',
  title: 'Handler Lifecycle',
  kicker: '00 · Preface',
  breadcrumb: ['Manual', 'Handler Lifecycle'],
  icon: ICONS.flow,
};
PAGES['common'] = {
  type: 'common',
  path: 'common',
  title: 'Common API',
  kicker: '00 · Preface',
  breadcrumb: ['Manual', 'Common API'],
  icon: ICONS.api,
};

// Per-metric pages
METRICS.forEach((m) => {
  PAGES[m.id] = {
    type: 'metric',
    path: m.id,
    title: m.name,
    kicker: `${m.num} · Metric`,
    breadcrumb: ['Metrics', m.name],
    metric: m,
    icon: m.icon,
  };
  HANDLERS.forEach((h, i) => {
    const hPath = `${m.id}/${h.slug}`;
    PAGES[hPath] = {
      type: 'handler',
      path: hPath,
      title: h.name,
      kicker: `${m.num}.${h.letter} · ${m.name}`,
      breadcrumb: ['Metrics', m.name, h.name],
      metric: m,
      handler: h,
      handlerSlug: h.slug,
      content: m.handlers[h.slug],
      api: buildApiForHandler(h.slug, m),
      icon: m.icon,
    };
  });
});

/* ───────────── Navigation structure ─────────────── */

const NAV = [
  {
    label: 'Manual',
    num: '00',
    items: [
      { path: '', title: 'Introduction', icon: ICONS.book },
      { path: 'lifecycle', title: 'Handler Lifecycle', icon: ICONS.flow },
      { path: 'common', title: 'Common API', icon: ICONS.api },
    ],
  },
  {
    label: 'Metrics',
    num: '01–06',
    items: METRICS.map((m) => ({
      path: m.id,
      title: m.name,
      icon: m.icon,
      num: m.num,
      children: HANDLERS.map((h) => ({
        path: `${m.id}/${h.slug}`,
        title: h.name,
      })),
    })),
  },
];

/* ───────────── Linear order (for pager) ─────────────── */

const ORDER = [''];
ORDER.push('lifecycle', 'common');
METRICS.forEach((m) => {
  ORDER.push(m.id);
  HANDLERS.forEach((h) => ORDER.push(`${m.id}/${h.slug}`));
});
