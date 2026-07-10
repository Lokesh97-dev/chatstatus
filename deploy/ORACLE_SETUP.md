# Oracle Cloud, from an empty account — the full walkthrough

This is the zero-to-live guide for someone who just signed up for Oracle Cloud
Infrastructure (OCI) and has **no compartments, no VCN, no instance** — nothing
but a login. If you already have a VCN and just want the fast path, use
[DEPLOY.md](DEPLOY.md) instead; this document is the expanded version of its
Step 1.

Total time: ~45–60 minutes, mostly waiting on Oracle's console and DNS
propagation. Cost: $0 if you stay inside Always Free limits (this guide does).

---

## 0. Before you start — read this once

**Oracle changed the free allowance in June 2026.** The free Ampere A1 compute
shape used to give you 4 OCPUs / 24 GB RAM at no charge. As of mid-June 2026,
accounts that are still on the free tier only (no credit card on file) are
capped at **2 OCPUs / 12 GB RAM** total, across all Ampere A1 instances in the
tenancy. If you later add a payment method and convert to Pay-As-You-Go, you
may be able to reclaim 4/24 at $0 charged — but don't count on it while
following this guide. **Everything below targets 2 OCPU / 12 GB**, which is
still comfortably enough to run Beacon (Next.js app + SQLite + the 30s
monitor scheduler) for a small-to-mid customer base.

**Have these ready before you begin:**
- A domain name you control (any registrar — Namecheap, Cloudflare, Google
  Domains successor, etc.) so you can add a DNS record later. You can do
  everything up through the instance being reachable by IP without one, but
  HTTPS setup (Step 6) needs the domain.
- An SSH key pair. If you don't have one:
  - **Windows (PowerShell):** `ssh-keygen -t ed25519 -f $HOME\.ssh\beacon_oci`
    — press Enter twice for no passphrase, or set one and remember it.
  - This creates `beacon_oci` (private key, keep secret) and
    `beacon_oci.pub` (public key, you'll paste this into OCI).

---

## 1. Create the account (skip if already done)

1. Go to `cloud.oracle.com` → **Start for free**.
2. Fill in email, verify it, set a password, fill in address/phone, verify
   phone by SMS.
3. **Home region**: pick the region physically closest to your users (e.g.
   `us-ashburn-1` for US East). This choice is **permanent** — you cannot
   move a tenancy's home region later without opening a support ticket, and
   Always Free resources are only guaranteed in your home region.
4. Add a credit card for identity verification. **This does not enroll you
   in Pay-As-You-Go** — Oracle explicitly will not auto-charge you past the
   free tier without you manually upgrading. You'll land in the OCI Console
   once this completes.

---

## 2. Create the VCN (Virtual Cloud Network)

You have no network yet, so nothing can be reached from the internet until
you create one. The fastest correct path is Oracle's wizard, which creates
the VCN, an internet gateway, a route table, and a security list together —
doing this manually is much more error-prone.

1. In the OCI Console, click the **☰ hamburger menu** (top-left) →
   **Networking → Virtual Cloud Networks**.
2. Make sure the **Compartment** selector (left sidebar) is set to your root
   compartment — on a brand-new account there's usually only one, named
   after your tenancy.
3. Click **Start VCN Wizard**.
4. Choose **Create VCN with Internet Connectivity** → **Start VCN Wizard**.
5. Fill in:
   - **VCN Name**: `beacon-vcn`
   - Leave the CIDR blocks at their defaults (`10.0.0.0/16` with a
     `10.0.0.0/24` public subnet and `10.0.1.0/24` private subnet) unless
     you already have overlapping networks elsewhere — you don't, on a
     fresh account.
6. Click **Next**, review, then **Create**. This takes under a minute and
   creates:
   - The VCN itself
   - A **public subnet** (`beacon-vcn-Public-Subnet-...`) — your instance
     goes here
   - A **private subnet** (unused by this deployment — you can ignore it)
   - An **Internet Gateway**, wired into the public subnet's route table
   - A default **Security List** on the public subnet, pre-opened for SSH
     (port 22) only

You now have a network. The instance you create in Step 3 must be placed in
the **public subnet**, or it will have no path to the internet.

---

## 3. Create the compute instance

1. **☰ menu → Compute → Instances → Create Instance.**
2. **Name**: `beacon-vm`.
3. **Compartment**: same root compartment as the VCN.
4. **Placement**: leave default (Oracle picks an availability domain).
5. **Image and shape**:
   - Click **Edit** next to Image. Select **Canonical Ubuntu → 24.04**.
     Confirm it shows **"aarch64"**/ARM — you need the ARM build for the
     Ampere shape, not the x86 image.
   - Click **Edit** next to Shape. Under **Instance shape**, pick
     **Ampere** → **VM.Standard.A1.Flex**.
   - Set **OCPU count = 2** and **Memory (GB) = 12** (see the note in
     Step 0 on why not 4/24). Sliding either value higher will either be
     rejected at launch or silently start billing you — don't exceed 2/12
     unless you've confirmed your tenancy is PAYG.
6. **Networking**: it should already show your `beacon-vcn` and its public
   subnet as the default (created in Step 2). Confirm:
   - **Subnet**: the *Public* subnet, not Private.
   - **Assign a public IPv4 address**: toggled **on**. Without this the
     instance is unreachable and the rest of this guide won't work.
7. **Add SSH keys**: choose **Paste public keys** and paste the contents of
   `beacon_oci.pub` from Step 0. (On Windows:
   `Get-Content $HOME\.ssh\beacon_oci.pub | Set-Clipboard`, then paste.)
8. **Boot volume**: leave the default (~50 GB is fine; Always Free includes
   up to 200 GB of block storage total across all volumes — don't raise
   this unless you need it, as boot volumes above the free allotment bill
   per GB/month).
9. Click **Create**. Provisioning takes 1–3 minutes.

**If you get "Out of host capacity" for Ampere A1:** this is Oracle's most
common Always Free friction point — free-tier ARM capacity in busy regions
is genuinely scarce. Fixes, roughly in order of effort:
- Just click **Create** again a few times over the next few minutes/hours —
  capacity frees up as other free-tier instances get reclaimed.
- Try a different **availability domain** in the Placement section, if your
  region has more than one.
- Try at an off-peak hour (very early morning US time tends to be better).
- As a last resort, switch **Shape** to **VM.Standard.E2.1.Micro** (x86,
  always-free eligible, 1 OCPU/1GB ×2 instances allowed) to get *something*
  running now — but it's tight for this app (Next.js build + SQLite +
  scheduler); treat it as temporary and retry Ampere later.

Once the instance shows **Running**, note its **Public IP Address** from the
instance detail page — you'll need it for the rest of this guide.

---

## 4. Open ports 80 and 443 in the Security List

The VCN wizard only opened port 22 (SSH). Your app needs 80 (HTTP, for the
Let's Encrypt certificate handshake) and 443 (HTTPS) open too.

1. **☰ menu → Networking → Virtual Cloud Networks → `beacon-vcn`.**
2. Click the **public subnet** (`beacon-vcn-Public-Subnet-...`).
3. Under **Security Lists**, click the default security list
   (`Default Security List for beacon-vcn`).
4. Click **Add Ingress Rules**. Add two rules (or one, twice):

   | Field | Rule 1 | Rule 2 |
   |---|---|---|
   | Source Type | CIDR | CIDR |
   | Source CIDR | `0.0.0.0/0` | `0.0.0.0/0` |
   | IP Protocol | TCP | TCP |
   | Destination Port Range | `80` | `443` |

5. Click **Add Ingress Rules** to save.

This is a network-level firewall in front of the VM. The VM's own OS
firewall (iptables) is opened separately by `setup.sh` in Step 7 — you need
**both** open, which is a common source of confusion: OCI's security list
controls traffic to the VM, iptables controls traffic once it's on the VM.

---

## 5. Confirm SSH access

From your machine:

```bash
ssh -i $HOME/.ssh/beacon_oci ubuntu@YOUR_PUBLIC_IP
```

(PowerShell users: same command works if OpenSSH client is installed, which
it is by default on Windows 10/11.)

First connection will ask to confirm the host fingerprint — type `yes`. If
this hangs or is refused, double check: the instance is `Running`, you used
the `ubuntu` user (Canonical images, not `opc`), the security list from
Step 4 includes port 22 (it should, from the wizard), and you're using the
matching private key.

---

## 6. Point your domain at the instance

At your DNS provider's dashboard, add an **A record**:

| Type | Name | Value |
|---|---|---|
| A | `@` (root domain) | YOUR_PUBLIC_IP |
| A | `app` (optional, if you want a subdomain instead) | YOUR_PUBLIC_IP |

DNS propagation is usually minutes, sometimes up to an hour. You can proceed
with the next steps while it propagates — Caddy will retry the HTTPS
handshake automatically once the domain resolves.

---

## 7. Install and run Beacon

SSH into the VM and clone the repo (it's public, so no credentials are needed):

```bash
ssh -i $HOME/.ssh/beacon_oci ubuntu@YOUR_PUBLIC_IP
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/Lokesh97-dev/chatstatus.git ~/beacon
cd ~/beacon
bash deploy/setup.sh yourdomain.com
```

This one script (`deploy/setup.sh`) does everything on the VM side:
installs Node.js 24 and Caddy, copies the app into `/opt/beacon`, runs
`npm ci`, generates a fresh `.env` with a random session secret and your
domain in `APP_URL`, pushes the database schema, builds the app, installs
it as a systemd service (`beacon`), configures Caddy for automatic HTTPS on
your domain, and opens the VM's own iptables for 80/443.

It takes 5–10 minutes, mostly `npm ci` and `npm run build` on the Ampere
ARM CPU.

When it finishes: `https://yourdomain.com` should load once DNS has
propagated. If it's not up yet, check `journalctl -u beacon -f` on the VM
for errors, and `sudo systemctl status caddy` to see if the certificate
issuance is still waiting on DNS.

---

## 8. Add your API keys

The app runs without any of these (extractive chat answers, simulated
billing, in-app-only alerts), but for a real deployment:

```bash
nano /opt/beacon/.env
sudo systemctl restart beacon
```

- **`ANTHROPIC_API_KEY`** — create at `console.anthropic.com`. Without this
  the chatbot falls back to extractive (non-LLM) answers.
- **Stripe** (`STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO`,
  `STRIPE_PRICE_BUSINESS`, `STRIPE_WEBHOOK_SECRET`) — create two recurring
  prices in the Stripe dashboard (Pro $49/mo, Business $119/mo), and a
  webhook endpoint at `https://yourdomain.com/api/stripe/webhook` listening
  for `checkout.session.completed`, `customer.subscription.updated`,
  `customer.subscription.deleted`.
- **SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
  `ALERT_FROM`) — any provider; Brevo's free tier works for downtime alert
  emails.

---

## 9. Verify it's actually working

- Visit `https://yourdomain.com` — the landing page should load over HTTPS
  with a valid certificate (padlock, no warnings).
- `/login` → sign in with `demo@beacon.app` / `demo1234` if you ran the
  seed script, or sign up fresh.
- Delete or reconfigure the seeded demo monitors — they point at
  `localhost:3000`, which is meaningless in production.

---

## 10. Backups (recommended before you have real customer data)

```bash
sudo apt-get install -y sqlite3
crontab -e
```

Add:

```
0 3 * * * /opt/beacon/deploy/backup.sh
```

This snapshots SQLite nightly (safe under WAL mode, even while the app is
running), gzips it, and keeps the last 14 locally. To also push
off-instance (recommended — a lost VM shouldn't mean lost data):

1. **☰ menu → Storage → Object Storage → Buckets → Create Bucket**, name it
   `beacon-backups`, default settings are fine (Always Free includes 20 GB
   of Object Storage).
2. On the VM, install and configure the OCI CLI (`bash -c "$(curl -L
   https://raw.githubusercontent.com/oracle/oci-cli/master/scripts/install/install.sh)"`,
   then `oci setup config` — this needs an API signing key, which you
   generate under **Profile → User Settings → API Keys** in the console).
3. Once `oci os object list --bucket-name beacon-backups` works,
   `backup.sh` will start uploading automatically — it already checks for
   the `oci` CLI and no-ops gracefully if it's absent.

---

## Troubleshooting quick reference

| Symptom | Likely cause |
|---|---|
| "Out of host capacity" creating the instance | Free ARM capacity is scarce; retry, try another AD, try off-peak. See Step 3. |
| Can SSH but site doesn't load | Security list (Step 4) missing 80/443, or Caddy hasn't gotten a cert yet — check `sudo systemctl status caddy` and confirm DNS resolves (`nslookup yourdomain.com`). |
| Site loads over HTTP but not HTTPS | DNS not propagated yet when Caddy first tried, or the A record is wrong. Caddy retries automatically; `sudo systemctl restart caddy` after DNS confirms resolving. |
| `npm run build` fails on the VM | Usually low memory during build on a 2 OCPU/12 GB box under heavy load — rare at this size, but if it happens, add a swap file (`sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`). |
| Instance was there yesterday, gone today | Free-tier "reclamation" — Oracle can reclaim idle Always Free instances after a stretch of near-zero CPU usage. A live app with real traffic won't trigger this; a blank test instance sitting idle for weeks might. |
| Login shows "Invalid origin" | `APP_URL` in `/opt/beacon/.env` doesn't match the URL you're visiting from (e.g. you're hitting the bare IP instead of the domain). Always use `https://yourdomain.com`, not the IP, once DNS is live. |

## Operations cheat-sheet (same as DEPLOY.md)

| Task | Command |
|---|---|
| Logs | `journalctl -u beacon -f` |
| Restart | `sudo systemctl restart beacon` |
| Update app | `cd /opt/beacon && git pull && npm install && npm run build && sudo systemctl restart beacon` |
| DB console | `sqlite3 /opt/beacon/data/beacon.db` |
