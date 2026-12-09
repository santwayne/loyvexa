# Loyvexa — Deployment guide (Hinglish)

Repo: `santwayne/loyvexa` · Branch: `main`
Live: https://loyvexa.wayneesolutions.com (console: `/admin/`, partner app: `/app/`)
Server: apna alag AWS EC2 (Ubuntu), user `ubuntu`.

| Cheez | Kahan hai |
| --- | --- |
| Code | `~/loyvexa` (git remote SSH alias `github-loyvexa` se pull hota hai) |
| App chalane wala | **Docker** (PM2 nahi hai). Containers: `loyvexa-api-1` (127.0.0.1:4000), `loyvexa-worker-1`, `loyvexa-db-1` (Postgres 16) |
| Database password | `~/loyvexa/.env` me asli `DATABASE_URL` |
| Zaroori file | `~/loyvexa/docker-compose.override.yml` (git me nahi hai). Ye `.env` ka DB password containers ko deta hai. **Isko kabhi delete mat karna**, warna containers `auth_failed` se crash honge (19 Nov ko ~10 minute site band rahi thi) |
| Migrations | `src/db/migrations/*.sql`, api container start hote hi apne aap chalti hain |

---

## 1. Deploy se pehle (2 minute)

1. GitHub pe dekh lo ki PR `main` me merge ho chuka hai.
2. Override file maujood hai, check karo:

```bash
cd ~/loyvexa
ls -l docker-compose.override.yml   # file dikhni chahiye
```

3. Database backup lo (DB container se):

```bash
mkdir -p ~/backups
docker exec loyvexa-db-1 pg_dump -U loyvexa loyvexa > ~/backups/loyvexa-$(date +%F-%H%M).sql
ls -lh ~/backups | tail -3
```

Agar `-U loyvexa` pe error aaye to `.env` ke `DATABASE_URL` me jo user hai wo lagao. Backup file 0 KB ki nahi honi chahiye.

## 2. Deploy (har baar yahi steps)

```bash
cd ~/loyvexa
git pull origin main
docker compose up -d --build
```

Bas. Naye migrations api start hote waqt apne aap lag jaate hain.

## 3. Deploy ke baad check (5 minute)

```bash
docker compose ps                                # teeno containers "Up"
docker logs loyvexa-api-1 --tail 50              # "applied 0xx_....sql" aur "Loyvexa API on :4000", koi laal error nahi
curl -s -o /dev/null -w "%{http_code}\n" https://loyvexa.wayneesolutions.com/admin/   # 200
```

Phir browser me (Loopdesk se "Open Loyvexa"):
1. Console khule, business ka naam upar dikhe.
2. Settings → **Payout account** panel dikhe.
3. Redemptions page pe upar payout ka box dikhe ("Manual payouts" ya "RazorpayX").

## 4. Kuch toot jaye to rollback

```bash
cd ~/loyvexa
git log --oneline -5
git checkout <pichla-commit-id>
docker compose up -d --build
```

Naye migrations ke table/column database me rehne do, purana code unhe ignore karta hai. Backup wapas lagana pade to pehle Pankaj se poochho:
`docker exec -i loyvexa-db-1 psql -U loyvexa loyvexa < ~/backups/loyvexa-<date>.sql`

Baad me `git checkout main` karke wapas main pe aa jao.

## 5. Is release (9 Dec 2026, Dogra bug list) ke liye extra steps

1. Deploy se **pehle**: Connectors page pe "rishab" wala Korvo (Royal) connector **Disable** karo (ya "New key" dabake purana key band karo). Deploy ke baad photographer ko Connectors page dikhega hi nahi.
2. Deploy chalao. Logs me `applied 010_dogra_bug_list.sql` dikhna chahiye.
3. Loopdesk me Dogra ki category **Photographer / studio** karo (Loopdesk file ka step 5). Uske baad Loyvexa console me "Referral partners" dikhna chahiye, aur Connectors / Invoices / Orders / AI calls gayab hone chahiye.
4. Dogra ke Loyvexa me Settings → Payout account → **Manual UPI** save karo (jab tak client RazorpayX nahi leta).
5. `.env` me `PAYOUT_PROVIDER` khaali ya `mock` ho to bhi production me ab payout **manual** chalega, fake "Paid" nahi hoga. Ye sahi hai, kuch badalna nahi hai.

## 6. RazorpayX lagana ho (client ka apna account)

Client se ye lo: Key ID, Key secret, RazorpayX account number (RazorpayX → My Account → Banking), aur ek webhook secret jo tum khud banao.
1. Loyvexa → Settings → Payout account → "RazorpayX (automatic)" → chaaron cheezein daalo → Save. Balance dikhe to connect ho gaya.
2. RazorpayX dashboard → Settings → Webhooks → URL `https://loyvexa.wayneesolutions.com/api/webhooks/payouts/razorpayx`, events `payout.processed`, `payout.reversed`, `payout.failed`, aur wahi webhook secret.

Keys kabhi WhatsApp pe ya screenshot me share mat karna.

## 7. Help

`docker logs loyvexa-api-1 --tail 100` ka output aur screenshot Pankaj ko bhejo. Koi key/password dikhe to kaat ke bhejo.
