/**
 * Live web data functions for Google Sheets: Google Trends, YouTube transcripts, Google Flights and
 * Hotels prices, Google search, Google Jobs and keyword ideas.
 * https://github.com/retracn/google-sheets-web-data  (MIT)
 *
 * Setup: Extensions → Apps Script → paste this file → Save → reload the sheet →
 * menu "Web data" → "Set Apify API token". Free Apify account: https://console.apify.com/sign-up
 *
 * Each call goes to an instant API on Apify and is billed to your own Apify account (fractions of a
 * cent). Results are cached for 6 hours, so recalculations and reopened sheets don't call again.
 */

var CACHE_SECONDS = 6 * 60 * 60;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Web data')
    .addItem('Set Apify API token', 'setApifyToken_')
    .addItem('Remove Apify API token', 'removeApifyToken_')
    .addItem('Function list', 'showHelp_')
    .addToUi();
}

function setApifyToken_() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Apify API token', 'Paste your token from console.apify.com → Settings → API & Integrations. It is saved only for your Google account (Apps Script user properties).', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() === ui.Button.OK && r.getResponseText().trim()) {
    PropertiesService.getUserProperties().setProperty('APIFY_TOKEN', r.getResponseText().trim());
    ui.alert('Saved. Try =GOOGLE_TRENDS("chatgpt, gemini") in any cell.');
  }
}

function removeApifyToken_() {
  PropertiesService.getUserProperties().deleteProperty('APIFY_TOKEN');
  SpreadsheetApp.getUi().alert('Token removed.');
}

function showHelp_() {
  SpreadsheetApp.getUi().alert([
    '=GOOGLE_TRENDS("term1, term2", "US", "past 12 months")',
    '=GOOGLE_TRENDING("GB")',
    '=YOUTUBE_TRANSCRIPT("https://youtu.be/…")',
    '=FLIGHT_PRICE("JFK", "LHR", "2027-03-10")   (cheapest fare)',
    '=FLIGHTS("JFK", "LHR", "2027-03-10", 10)',
    '=HOTELS("Paris", "2027-03-12", "2027-03-14", 10)',
    '=GOOGLE_SEARCH("best crm for startups", 10, "us")',
    '=GOOGLE_JOBS("data analyst", "London", "uk")',
    '=KEYWORD_IDEAS("standing desk", "google,amazon")'
  ].join('\n'));
}

function call_(slug, path, params) {
  var token = PropertiesService.getUserProperties().getProperty('APIFY_TOKEN');
  if (!token) throw new Error('Set your Apify API token first: menu Web data → Set Apify API token.');
  var qs = Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] != null; })
    .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
  var url = 'https://automationnation--' + slug + '.apify.actor' + path + '?' + qs;
  var cache = CacheService.getUserCache();
  var key = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url));
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  var text = res.getContentText(), json;
  try { json = JSON.parse(text); } catch (e) { json = { error: text.slice(0, 200) }; }
  if (res.getResponseCode() >= 400) throw new Error((json.error && (json.error.message || json.error)) || ('HTTP ' + res.getResponseCode()));
  if (text.length < 95000) cache.put(key, text, CACHE_SECONDS);
  return json;
}

// Date cells arrive as midnight in the spreadsheet's time zone, so format them in that zone (not UTC).
function d_(v) {
  if (!(v instanceof Date)) return String(v || '');
  var tz; try { tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(); } catch (e) { tz = Session.getScriptTimeZone(); }
  return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
}

/**
 * Google Trends interest over time (0–100) for up to 5 comma-separated terms.
 * @param {string} terms Comma-separated terms, e.g. "chatgpt, gemini"
 * @param {string} geo Country code such as "US" or "GB"; empty for worldwide
 * @param {string} time e.g. "past 7 days", "past 90 days", "past 12 months", "past 5 years"
 * @return A table: date, then one column per term
 * @customfunction
 */
function GOOGLE_TRENDS(terms, geo, time) {
  var j = call_('google-trends-scraper', '/interest', { q: String(terms), geo: geo || '', time: time || 'past 12 months' });
  var reports = j.reports || [];
  if (!reports.length) return 'No data';
  var header = ['date'].concat(reports.map(function (r) { return r.searchTerm; }));
  var rows = (reports[0].timeline || []).map(function (pt, k) {
    return [pt.date].concat(reports.map(function (r) { var p = (r.timeline || [])[k]; return p ? p.value : ''; }));
  });
  return [header].concat(rows);
}

/**
 * Today's trending Google searches in a country.
 * @param {string} geo Country code, e.g. "US", "GB"
 * @param {number} max Maximum rows (default 20)
 * @return A table: trend, search volume, started
 * @customfunction
 */
function GOOGLE_TRENDING(geo, max) {
  var j = call_('google-trends-scraper', '/trending', { geo: geo || 'US', hours: 24, max: max || 20 });
  return [['trend', 'searchVolume', 'started']].concat((j.trends || []).map(function (t) {
    return [t.query || t.title || t.trend || '', t.searchVolume || t.searchVolumeText || '', t.startedAt || t.started || ''];
  }));
}

/**
 * Full transcript of a YouTube video (or TikTok) as text.
 * @param {string} url Video URL
 * @return The transcript (cut at 49,000 characters, the cell limit)
 * @customfunction
 */
function YOUTUBE_TRANSCRIPT(url) {
  var j = call_('youtube-transcript-scraper', '/transcript', { url: String(url), timestamps: 'false' });
  return String(j.transcript || '').slice(0, 49000);
}

/**
 * Cheapest Google Flights one-way fare for a route and date.
 * @param {string} from Departure airport code, e.g. "JFK"
 * @param {string} to Arrival airport code, e.g. "LHR"
 * @param {string|Date} date Departure date (YYYY-MM-DD or a date cell)
 * @param {string} currency Optional, e.g. "GBP" (default USD)
 * @return The lowest price, as a number
 * @customfunction
 */
function FLIGHT_PRICE(from, to, date, currency) {
  var j = call_('google-flights-scraper', '/flights', { from: from, to: to, date: d_(date), currency: currency || 'USD', max: 20 });
  var prices = (j.flights || []).map(function (f) { return f.price; }).filter(function (p) { return typeof p === 'number'; });
  return prices.length ? Math.min.apply(null, prices) : 'No flights';
}

/**
 * Google Flights results for a route and date.
 * @param {string} from Departure airport code
 * @param {string} to Arrival airport code
 * @param {string|Date} date Departure date
 * @param {number} max Maximum flights (default 10)
 * @return A table: price, airlines, departure, arrival, duration, stops
 * @customfunction
 */
function FLIGHTS(from, to, date, max) {
  var j = call_('google-flights-scraper', '/flights', { from: from, to: to, date: d_(date), max: max || 10 });
  return [['price', 'airlines', 'departure', 'arrival', 'duration', 'stops']].concat((j.flights || []).map(function (f) {
    return [f.price, (f.airlines || []).join(', '), f.departure, f.arrival, f.duration, f.stops];
  }));
}

/**
 * Google Hotels prices for a city and dates.
 * @param {string} q City or area, e.g. "Paris"
 * @param {string|Date} checkIn Check-in date
 * @param {string|Date} checkOut Check-out date
 * @param {number} max Maximum hotels (default 10)
 * @return A table: hotel, price per night, rating, reviews, stars
 * @customfunction
 */
function HOTELS(q, checkIn, checkOut, max) {
  var j = call_('google-hotels-scraper', '/hotels', { q: q, checkIn: d_(checkIn), checkOut: d_(checkOut), max: max || 10 });
  return [['hotel', 'pricePerNight', 'rating', 'reviews', 'stars']].concat((j.hotels || []).map(function (h) {
    return [h.name, h.pricePerNight, h.rating, h.reviewCount, h.hotelClass];
  }));
}

/**
 * Google web results.
 * @param {string} q Search query (Google operators like site: work)
 * @param {number} num Results, 1–10 (default 10)
 * @param {string} gl Country code, e.g. "us"
 * @return A table: title, link, snippet
 * @customfunction
 */
function GOOGLE_SEARCH(q, num, gl) {
  var j = call_('google-custom-search-api', '/customsearch/v1', { q: q, num: num || 10, gl: gl || '' });
  return [['title', 'link', 'snippet']].concat((j.items || []).map(function (i) { return [i.title, i.link, i.snippet]; }));
}

/**
 * Live Google Jobs listings.
 * @param {string} q Job title or keywords
 * @param {string} location City or region
 * @param {string} country Country code, e.g. "us", "uk"
 * @return A table: title, company, location, salary, link
 * @customfunction
 */
function GOOGLE_JOBS(q, location, country) {
  var j = call_('google-jobs-scraper', '/jobs', { q: q, location: location || '', country: country || '', limit: 10 });
  return [['title', 'company', 'location', 'salary', 'link']].concat((j.jobs || []).map(function (x) {
    var apply = (x.applyLinks || [])[0];
    return [x.title, x.companyName, x.location, x.salaryText || '', (apply && (apply.url || apply.link)) || x.jobUrl || ''];
  }));
}

/**
 * Keyword ideas from Google, YouTube and Amazon autocomplete.
 * @param {string} seed Seed keyword
 * @param {string} sources Comma-separated: google, youtube, amazon (default google)
 * @param {string} country Country code (default us)
 * @return A one-column list of keywords
 * @customfunction
 */
function KEYWORD_IDEAS(seed, sources, country) {
  var j = call_('keyword-suggestions-scraper', '/suggest', { q: seed, sources: sources || 'google', country: country || 'us', questions: 'true', limit: 200 });
  return [['keyword']].concat((j.keywords || []).map(function (k) { return [k.keyword]; }));
}
