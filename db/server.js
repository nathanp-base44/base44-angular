import express from 'express';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.PGHOST || 'postgres',
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || 'orders',
  password: process.env.PGPASSWORD || 'orders',
  database: process.env.PGDATABASE || 'orders',
});

const app = express();
app.use(express.json());

app.get('/api/orders', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, customer, product, category, amount, status, date FROM orders ORDER BY date DESC'
  );
  res.json(rows);
});

app.get('/api/financials', async (_req, res) => {
  try {
    const [totals, monthly, byCategory, byStatus] = await Promise.all([
      pool.query(`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE status = 'Paid'), 0)::int AS "grossRevenue",
          COALESCE(SUM(amount) FILTER (WHERE status = 'Pending'), 0)::int AS "pendingRevenue",
          COALESCE(SUM(amount) FILTER (WHERE status = 'Refunded'), 0)::int AS "refundedRevenue",
          COUNT(*) FILTER (WHERE status = 'Paid')::int AS "paidOrders",
          COUNT(*)::int AS "orders",
          COUNT(DISTINCT customer)::int AS "customers"
        FROM orders
      `),
      pool.query(`
        SELECT
          to_char(date::date, 'YYYY-MM') AS month,
          COALESCE(SUM(amount) FILTER (WHERE status = 'Paid'), 0)::int AS revenue,
          COALESCE(SUM(amount) FILTER (WHERE status = 'Refunded'), 0)::int AS refunds,
          COUNT(*)::int AS orders
        FROM orders
        GROUP BY 1
        ORDER BY 1
      `),
      pool.query(`
        SELECT
          category,
          COALESCE(SUM(amount) FILTER (WHERE status <> 'Refunded'), 0)::int AS revenue,
          COUNT(*)::int AS orders
        FROM orders
        GROUP BY category
        ORDER BY revenue DESC
      `),
      pool.query(`
        SELECT status, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::int AS amount
        FROM orders
        GROUP BY status
        ORDER BY amount DESC
      `),
    ]);

    const t = totals.rows[0];
    res.json({
      totals: {
        ...t,
        netRevenue: t.grossRevenue - t.refundedRevenue,
        avgOrderValue: t.paidOrders > 0 ? Math.round(t.grossRevenue / t.paidOrders) : 0,
      },
      monthly: monthly.rows,
      byCategory: byCategory.rows,
      byStatus: byStatus.rows,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ status: 'error', error: String(err) });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, '0.0.0.0', () => console.log(`orders-api listening on ${port}`));
