---
title: Why AutoLang syncs failed with a 500, and how we fixed it
date: 2026-12-04
summary: After a week of daily use, syncs started failing now and then, and only reconnecting seemed to help. The real cause was a three-second default in AWS Lambda.
---

After about a week of using AutoLang every day, the toolbar icon started showing an amber `!` every so often. The popup said:

```
Connected
Durva's Notion

Last sync failed: 500: Sync failed
```

Sometimes it said `Failed to fetch` instead. Connecting the Notion workspace again always made it work, so the obvious guess was that something about the connection was wearing out.

## The first guess: an expiring token

AutoLang keeps the token Notion gives it at sign-in on the backend, and it never refreshes it. Expiring tokens would explain "reconnecting fixes it" neatly.

It didn't fit the error, though. When Notion gets an expired token it answers **401**, and AutoLang passes that status straight on to the extension, which shows *Connect your Notion workspace*, not a 500.

## Reading the error properly

Two details in the popup were more useful than the guess:

- **"Sync failed"** is the extension's fallback text. When the backend fails it always explains why in an `error` field, and the extension shows that. So this 500 came from something in front of our code, not from our code.
- **"Failed to fetch"** is what Chrome says when a request gets no answer at all.

And reconnecting wasn't really fixing anything. Connecting syncs every open page again, and that sync simply happened to work. The extension had never tried again on its own, so a single failure stayed on the badge until the next edit.

## What the logs said

The backend runs on AWS Lambda, and its CloudWatch logs had the answer in one line:

```
REPORT  Duration: 3000.00 ms  Memory Size: 128 MB  Max Memory Used: 116 MB  Status: timeout
```

The function was still on Lambda's defaults: **3 seconds** to finish and **128 MB** of memory. A sync reads every block on the page from Notion, looks up each code block's history in DynamoDB, and updates the ones that changed, one step after another. Lambda also gives CPU in proportion to memory, so at 128 MB a cold start spent much of those 3 seconds just loading code. Busy pages and cold starts ran out of time, Lambda stopped them, and API Gateway answered with a bare 500.

## The fix

Two settings, and two changes to the code.

**Lambda settings:**

- Timeout: 3 seconds → **25 seconds**, still under API Gateway's 30-second limit
- Memory: 128 MB → **512 MB**, which brings more CPU, so cold starts and language detection are much faster

**Retries in the extension.** A sync that fails for a temporary reason (no answer, a 5xx or a 429) is now tried again after 2, 5 and 15 seconds. The amber `!` only appears if all three fail. The waits add up to less than 30 seconds, because Chrome stops an idle extension service worker after 30 seconds and a pending retry would go with it.

**Errors the extension can read.** The backend now answers any error it didn't expect as JSON with a readable message, and logs the cause. If something new goes wrong, the badge says what it was.

## What we took away

- Look at the `REPORT` line in CloudWatch first. `Status: timeout`, or memory used close to the limit, explains a bare 500 straight away.
- An error the app can't read hides its cause. Every answer from the backend should say what went wrong.
- A failure that only clears on the next edit *looks* permanent. Temporary failures deserve a retry.

The full investigation, with every dead end, is on the [AutoLang wiki](https://github.com/durva7px/Notion-Autolang/wiki).
