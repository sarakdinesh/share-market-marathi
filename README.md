# शेअर बाजार शाळा (Share Market Marathi)

A Marathi-first (mr-IN) app for learning the Indian share market and practising with your own data.
Every screen, message, lesson, quiz and explanation is in conversational Marathi (Devanagari). Standard
trading terms stay in English exactly as traders see them in Kite (Stop Loss, Strike Price, Open Interest, VWAP…).

> हे ॲप फक्त शिकण्यासाठी आहे. इथली कोणतीही माहिती गुंतवणूक सल्ला नाही.

## What it does

| Area | What you get |
| --- | --- |
| पहिली ओळख (Onboarding) | Marathi from the first screen, disclaimer, start with sample data or your own |
| डेटा आयात (Import) | CSV and ZIP import (many files at once), Kite-style headers, IST timestamps, row-level Marathi validation errors, missing/stale data warnings, original headers and symbols preserved |
| आजचे Setups | Equity: previous-day-High 15-minute breakout, 20-day High breakout, RSI pullback. Futures: price + Open Interest buildup. Options: debit spreads from fresh Premium and Bid/Ask. Each setup explains **why the rule matched, what confirms it, and why/when it is invalidated**, with an annotated chart and a plain-Marathi chart reading |
| शिका (Lessons) | 12 lessons Beginner → Intermediate → Advanced, annotated charts with Marathi captions, every term explained in Marathi on first use, quizzes with answer explanations, progress |
| शब्दकोश (Glossary) | 60 terms: English term, Marathi explanation, worked example; searchable in English or Marathi |
| Strategy Builder | Entry rules, filters, Stop Loss/Target rules; the whole strategy is rewritten in plain Marathi as you build it |
| Backtest | Next-bar-open entries (no look-ahead), conservative same-bar stop handling, brokerage + charges + slippage deducted, drawdown, profit factor, equity curve, trade list |
| Paper Trading Journal | Log trades from a setup or by hand, risk in ₹ and % of capital, close with exit, mood, whether the plan was followed, lesson learned |
| Options Lab | Presets (Long Call/Put, spreads, Short Straddle, Iron Condor) or legs from today's setup; payoff at expiry and today, Breakeven, max profit/loss, Greeks, Marathi explanations and risk warnings; clearly labelled hypothetical example when no fresh premiums exist |

## Using it to practise for real trading

* **आज** (Today): market mood from NIFTY 50, today's matched share setups as trade ideas with Entry, Stop Loss,
  Target and a quantity sized so a Stop Loss hit costs at most your risk % (default 1% of capital), plus stocks close to a Breakout.
* **सराव** (Practice): "सराव सुरू करा" adds a paper trade that closes itself when daily prices reach the Stop Loss or Target
  (Stop Loss assumed if one candle touches both). Win rate, average R, plan discipline, the running profit/loss line and the largest fall.
* **The path शिका → सराव → छोटे खरे व्यवहार**: real money is suggested only after the beginner lessons and at least 30 practice
  trades with a net profit, average R above 0 and the plan followed at least 80% of the time. Real trades are logged separately
  (the app never places orders).
* **तुम्ही काय कराल?**: decide on real past 20-day High Breakouts, then see what the next 15 days did.
* **किती शेअर्स घ्यायचे?**: position size calculator. Futures and Options sit under "Advanced" with a risk note.

No setup guarantees a profit; the app says so wherever it shows a trade idea.

## Real daily data (NSE / BSE)

The GitHub Pages workflow runs on weekdays at 18:15 and 21:00 IST. It downloads the official end-of-day
bhavcopy from NSE (or from BSE when NSE has no file) for the NIFTY 50 stocks and the NIFTY 50 / NIFTY BANK
indices, keeps about one year of daily candles, and publishes them with the app as `data/eod.json`.
The data file is stored on the `market-data` branch. A weekday with no file on either exchange is recorded
as a holiday, so the app doesn't warn about stale data on that day. The app loads this file on start-up, and
it can be turned off in Settings. To track more stocks, add their symbols to `extra` in `data/watchlist.json`.
Prices belong to NSE/BSE; the data is for learning only.

## Language system

* All interface text lives in one central catalog: `src/i18n/locales/mr/` (common, screens, setups, charts, tools).
* Lesson and glossary content lives in `src/content/mr/`, separate from both the UI catalog and the strategy logic.
* Logic (`src/lib/`) never builds sentences; it returns `{ key, params }` messages that the UI renders through `t()`.
* `t()` throws on a missing key or parameter, and every additional locale must provide every key (enforced by the
  `Catalog` type), so there are no partial screens and no automatic English fallback.
* Numbers use familiar digits with Indian grouping (₹1,23,456.50), times like 09:15, dates like `1 डिसेंबर 2026`,
  always in Asia/Kolkata.
* Devanagari is rendered with a bundled Noto Sans Devanagari font (works offline).

## CSV format

First row is headers (case-insensitive). Recognised columns: `date` (or `datetime`/`timestamp`), `symbol`/`tradingsymbol`,
`open`, `high`, `low`, `close` (or `ltp`), `volume`, `oi`, `instrument_type` (EQ/FUT/CE/PE), `strike`, `expiry`, `bid`, `ask`,
`underlying`. If there is no symbol column, the symbol comes from the file name (`RELIANCE_15minute.csv` → `RELIANCE`).
Times without a zone are read as IST. The app's import screen can download a sample ZIP (fictional symbols).

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (import, setups, backtest, options, Marathi catalog completeness/consistency)
npm run build
npm run e2e        # phone-width flow: first launch → import → setup → chart → payoff → backtest (needs Playwright)
```

Data stays on the device (IndexedDB + localStorage); nothing is sent to a server.
