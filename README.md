# Live web data in Google Sheets: Trends, flights, hotels, YouTube transcripts and more

**Nine spreadsheet functions that pull live data into Google Sheets:** `=GOOGLE_TRENDS("chatgpt, gemini")`, `=FLIGHT_PRICE("JFK","LHR","2027-03-10")`, `=YOUTUBE_TRANSCRIPT(A2)` and more. Copy one file into your sheet and there's nothing else to install.

| Function | Returns |
|---|---|
| `=GOOGLE_TRENDS("term1, term2", "US", "past 12 months")` | Google Trends interest over time (0–100), one column per term (up to 5) |
| `=GOOGLE_TRENDING("GB")` | Today's trending searches in a country, with search volume |
| `=YOUTUBE_TRANSCRIPT("https://youtu.be/…")` | The full transcript of a YouTube video or TikTok |
| `=FLIGHT_PRICE("JFK", "LHR", "2027-03-10", "USD")` | The cheapest Google Flights fare, as a number |
| `=FLIGHTS("JFK", "LHR", "2027-03-10", 10)` | Fares with airlines, times, duration and stops |
| `=HOTELS("Paris", "2027-03-12", "2027-03-14", 10)` | Google Hotels price per night, rating, reviews, stars |
| `=GOOGLE_SEARCH("best crm for startups", 10, "us")` | Google results: title, link, snippet |
| `=GOOGLE_JOBS("data analyst", "London", "uk")` | Live jobs: title, company, location, salary, apply link |
| `=KEYWORD_IDEAS("standing desk", "google,amazon")` | Autocomplete keyword ideas and questions |

Dates can be text (`"2027-03-10"`) or a date cell.

## Setup (2 minutes)

1. In your sheet: **Extensions → Apps Script**. Delete what's there, paste [`Code.gs`](Code.gs) and click **Save**.
2. Reload the sheet. A **Web data** menu appears: choose **Set Apify API token**. Google asks you to authorise the script the first time; it needs to reach the internet and store your token.
3. Get a token: create a [free Apify account](https://console.apify.com/sign-up), which includes monthly credit, and copy the token from [Settings → API & Integrations](https://console.apify.com/settings/integrations).
4. Type a function in any cell.

## Ideas

- **Fare watch:** a column of dates with `=FLIGHT_PRICE("LHR","JFK",A2)` next to each, and conditional formatting on the cheapest.
- **Content research:** `=KEYWORD_IDEAS("air fryer")`, then `=GOOGLE_TRENDS` on the best five.
- **Video notes:** paste YouTube links in column A and `=YOUTUBE_TRANSCRIPT(A2)` in column B, then summarise with your AI add-on.
- **Job tracking:** `=GOOGLE_JOBS("product manager","Berlin","de")` on a sheet you check every Monday.

## Cost

Each call goes to an instant API on Apify and is billed to your Apify account. Results are cached for 6 hours, so recalculations, sorting and reopening the sheet don't call again.

| Data | Price |
|---|---|
| Google Trends | $0.001 per term |
| Transcripts | $0.001 each |
| Flights | $0.0005 per flight returned |
| Hotels | $0.001 per hotel |
| Google search | $0.005 per search |
| Jobs | about $0.002–0.0035 per job, plus a small per-search fee |
| Keywords | $0.0005 each |

## Notes

- **"Exceeded maximum execution time"**: Google gives spreadsheet functions 30 seconds. The first call after a quiet spell can take that long while the API wakes up; re-enter the formula and it answers in seconds.
- **Your token** is stored in your own Apps Script user properties. Other editors of the sheet need to set their own.
- **What the script contacts:** only `https://automationnation--<api>.apify.actor`, with your inputs and token. Read the code: about 200 lines.

## More

- Bigger jobs (thousands of keywords, whole YouTube channels, daily price alerts): the [AutomationNation Actors on Apify](https://apify.com/automationnation)
- No spreadsheet? [Free browser tools](https://retracn.github.io/automationnation-actors/tools/youtube-transcript-generator/) for transcripts, Trends, flights and keywords
- AI agents: [`npx -y automationnation-mcp`](https://github.com/retracn/automationnation-mcp)

MIT licensed. Not affiliated with Google.
