'use strict';

window.CRYO_LEVELS = [
  {
    name: 'Level 1: Tutorial Vault',
    hold: 1.2,
    cyc: [2.4, 0.9, 1.8],
    cc: [1.8, 1.2],
    delay: 6,
    time: 0,
    lanes: [
      {
        y: 240,
        start: 0.12,
        target: 0.65,
        tol: 0.04,
        bars: [{ p: 0.38, w: 0.05, o: 0 }],
        cr: [{ p: 0.52, o: 0 }]
      }
    ]
  },
  {
    name: 'Level 2: Split-Lane Vault',
    hold: 1.8,
    cyc: [1.5, 0.6, 1.3],
    cc: [1.0, 1.1],
    delay: 0,
    time: 70,
    lanes: [
      {
        y: 170,
        start: 0.88,
        target: 0.3,
        tol: 0.028,
        bars: [
          { p: 0.6, w: 0.05, o: 0 },
          { p: 0.42, w: 0.045, o: 1.6 }
        ],
        cr: [
          { p: 0.5, o: 0.5 },
          { p: 0.2, o: 1.2 }
        ]
      },
      {
        y: 320,
        start: 0.1,
        target: 0.72,
        tol: 0.028,
        bars: [
          { p: 0.35, w: 0.05, o: 0.8 },
          { p: 0.58, w: 0.045, o: 2.2 }
        ],
        cr: [
          { p: 0.46, o: 1.2 },
          { p: 0.66, o: 0 }
        ]
      }
    ]
  },
  {
    name: 'Level 3: Cryo Resonance Chamber',
    hold: 2.0,
    cyc: [1.3, 0.55, 1.15],
    cc: [0.95, 1.05],
    delay: 0,
    time: 80,
    lanes: [
      {
        y: 170,
        start: 0.1,
        target: 0.84,
        tol: 0.025,
        bars: [
          { p: 0.32, w: 0.048, o: 0.2 },
          { p: 0.55, w: 0.045, o: 1.4 },
          { p: 0.72, w: 0.045, o: 2.3 }
        ],
        cr: [
          { p: 0.24, o: 0.4 },
          { p: 0.64, o: 1.1 }
        ]
      },
      {
        y: 315,
        start: 0.9,
        target: 0.18,
        tol: 0.025,
        bars: [
          { p: 0.74, w: 0.048, o: 0.9 },
          { p: 0.5, w: 0.045, o: 2.0 },
          { p: 0.3, w: 0.045, o: 0.4 }
        ],
        cr: [
          { p: 0.62, o: 0.8 },
          { p: 0.38, o: 0.1 }
        ]
      }
    ]
  },
  {
    name: 'Level 4: Tri-Valve Core',
    hold: 2.0,
    cyc: [1.35, 0.55, 1.2],
    cc: [1.05, 0.95],
    delay: 0,
    time: 95,
    lanes: [
      {
        y: 112,
        start: 0.12,
        target: 0.76,
        tol: 0.026,
        bars: [
          { p: 0.34, w: 0.045, o: 0.0 },
          { p: 0.58, w: 0.045, o: 1.5 }
        ],
        cr: [{ p: 0.46, o: 0.3 }]
      },
      {
        y: 222,
        start: 0.88,
        target: 0.25,
        tol: 0.026,
        bars: [
          { p: 0.66, w: 0.045, o: 0.7 },
          { p: 0.42, w: 0.045, o: 2.1 }
        ],
        cr: [{ p: 0.54, o: 0.9 }]
      },
      {
        y: 332,
        start: 0.16,
        target: 0.62,
        tol: 0.026,
        bars: [{ p: 0.44, w: 0.048, o: 1.1 }],
        cr: [
          { p: 0.3, o: 0.5 },
          { p: 0.74, o: 1.4 }
        ]
      }
    ]
  },
  {
    name: 'Level 5: Absolute Zero Gauntlet',
    hold: 2.2,
    cyc: [1.1, 0.5, 1.1],
    cc: [0.85, 0.95],
    delay: 0,
    time: 105,
    lanes: [
      {
        y: 112,
        start: 0.9,
        target: 0.16,
        tol: 0.022,
        bars: [
          { p: 0.7, w: 0.045, o: 0.0 },
          { p: 0.48, w: 0.045, o: 0.9 },
          { p: 0.28, w: 0.045, o: 1.8 }
        ],
        cr: [
          { p: 0.59, o: 0.2 },
          { p: 0.37, o: 0.9 }
        ]
      },
      {
        y: 222,
        start: 0.08,
        target: 0.86,
        tol: 0.022,
        bars: [
          { p: 0.25, w: 0.045, o: 0.5 },
          { p: 0.5, w: 0.045, o: 1.4 },
          { p: 0.74, w: 0.045, o: 2.2 }
        ],
        cr: [
          { p: 0.38, o: 0.6 },
          { p: 0.62, o: 1.3 }
        ]
      },
      {
        y: 332,
        start: 0.92,
        target: 0.48,
        tol: 0.022,
        bars: [
          { p: 0.76, w: 0.045, o: 0.3 },
          { p: 0.6, w: 0.045, o: 1.5 }
        ],
        cr: [
          { p: 0.68, o: 0.4 },
          { p: 0.32, o: 1.0 }
        ]
      }
    ]
  }
];
