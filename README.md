# Crypto desk

## Deploy
1. Upload these files to the root of your GitHub repository.
2. Cloudflare dashboard > Workers & Pages > Create > Import a repository. Deploy command: `npx wrangler deploy`.
   The Worker name must match `name` in wrangler.toml.
3. For X posts: create a token at console.x.com, then add it to the Worker under
   Settings > Variables and Secrets as a secret named `X_BEARER_TOKEN`. Redeploy if needed.

If the deploy asks for a KV namespace ID, create a namespace under Storage & Databases > KV
and add `id = "..."` below `binding = "CACHE"` in wrangler.toml.

## X cost
X charges per post read (about $0.005). 10 posts once an hour is at most about $36 a month.
Raising the refresh rate raises the cost. Set a spending limit in the X console.

## Change coins, news feeds or accounts
Edit public/config.json and push. Each coin needs a USDT pair on Binance.
Check that the X account handles are the ones you want to follow.
