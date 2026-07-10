# Deploying Beacon to Oracle Cloud — Always Free tier ($0/month)

Total time: ~30 minutes. You need: an Oracle Cloud account (free), a domain name, and this repo.

## 1. Create the free VM (~10 min, in the OCI web console)

> **First time in OCI, no VCN yet?** Use [ORACLE_SETUP.md](ORACLE_SETUP.md) instead — it walks
> through creating the network and everything below click-by-click for an empty account.

1. Sign up / sign in at cloud.oracle.com.
2. **Compute → Instances → Create instance**
   - Image: **Ubuntu 24.04** (aarch64)
   - Shape: **Ampere A1.Flex** — set **2 OCPUs / 12 GB RAM**. Since June 2026 this is the Always
     Free maximum for accounts without a payment method on Pay-As-You-Go; 4/24 is no longer
     guaranteed on free-tier-only tenancies. If capacity is unavailable in your region, retry a
     few times or at a different hour.
   - Add your SSH public key
3. Create, then note the **public IP**.
4. **Networking → Virtual Cloud Networks → your VCN → Security List → Add Ingress Rules:**
   allow TCP **80** and **443** from `0.0.0.0/0`.

## 2. Point your domain (~2 min)

At your DNS provider, add an **A record**: `@` (and/or `app`) → the VM's public IP.

## 3. Install (~10 min, on the VM)

```bash
# On the VM: clone the repo (public — no credentials needed)
ssh ubuntu@YOUR_IP
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/Lokesh97-dev/chatstatus.git ~/beacon
cd ~/beacon
bash deploy/setup.sh yourdomain.com
```

The script installs Node 24 + Caddy, builds the app into `/opt/beacon`, creates the database,
installs a systemd service (`beacon`), configures Caddy with automatic HTTPS, and opens the
firewall. When DNS has propagated, `https://yourdomain.com` is live.

## 4. Configure secrets

```bash
nano /opt/beacon/.env      # add ANTHROPIC_API_KEY; later STRIPE_* and SMTP_*
sudo systemctl restart beacon
```

- **Anthropic**: create a key at console.anthropic.com → `ANTHROPIC_API_KEY`.
- **Stripe**: create two recurring prices (Pro $49/mo, Business $119/mo) → put the price IDs in
  `STRIPE_PRICE_PRO` / `STRIPE_PRICE_BUSINESS`; add a webhook endpoint
  `https://yourdomain.com/api/stripe/webhook` for events `checkout.session.completed`,
  `customer.subscription.updated`, `customer.subscription.deleted` → `STRIPE_WEBHOOK_SECRET`.
- **SMTP** (alert emails): any provider; Brevo's free tier works. Fill `SMTP_*` + `ALERT_FROM`.

## 5. Backups (recommended)

```bash
sudo apt-get install -y sqlite3
crontab -e     # add:
0 3 * * * /opt/beacon/deploy/backup.sh
```

Optionally install the OCI CLI and create a bucket `beacon-backups` — the script then uploads
each nightly snapshot to Object Storage (20 GB free).

## Operations cheat-sheet

| Task | Command |
|---|---|
| Logs | `journalctl -u beacon -f` |
| Restart | `sudo systemctl restart beacon` |
| Update app | `cd /opt/beacon && git pull && npm install && npm run build && sudo systemctl restart beacon` |
| DB console | `sqlite3 /opt/beacon/data/beacon.db` |

## Notes

- The seeded demo monitors point at `localhost:3000` — delete them in production or re-run
  without the seed (`npm run db:push` only).
- One VM comfortably runs the app + scheduler at this scale (WAL-mode SQLite, checks are
  lightweight HTTP requests). When you outgrow it, move Postgres/worker out first.
