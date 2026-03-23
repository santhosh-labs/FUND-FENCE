import express from 'express';
import sqlite3 from 'sqlite3';
import cors from 'cors';

const app = express();
const port = 3001;

// Explicit CORS for browser cross-origin requests (React on 5173 -> API on 3001)
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize SQLite Database
app.get('/', (req, res) => res.json({ message: "Fund Fence API is running" }));

const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to SQLite DB');
        db.serialize(() => {
            // Contracts Table
            db.run(`CREATE TABLE IF NOT EXISTS contracts (
                id TEXT PRIMARY KEY,
                title TEXT,
                description TEXT,
                counterpartyName TEXT,
                counterpartyEmail TEXT,
                currency TEXT,
                value REAL,
                startDate TEXT,
                endDate TEXT,
                expirationAction TEXT,
                otherExpirationDetails TEXT,
                status TEXT,
                initiator_uid TEXT,
                initiator_email TEXT,
                initiator_name TEXT,
                initiatorRole TEXT,
                initiator_signed INTEGER DEFAULT 0,
                counterparty_signed INTEGER DEFAULT 0,
                initiator_sig_url TEXT,
                counterparty_sig_url TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                content TEXT
            )`);
            // Safe migrations for existing databases
            db.run(`ALTER TABLE contracts ADD COLUMN initiator_email TEXT`, () => { });
            db.run(`ALTER TABLE contracts ADD COLUMN initiator_name TEXT`, () => { });
            db.run(`ALTER TABLE contracts ADD COLUMN initiator_sig_url TEXT`, () => { });
            db.run(`ALTER TABLE contracts ADD COLUMN counterparty_sig_url TEXT`, () => { });

            // Funds Table (Deposits/Releases)
            db.run(`CREATE TABLE IF NOT EXISTS funds (
                id TEXT PRIMARY KEY,
                contractId TEXT,
                amount REAL,
                type TEXT, -- deposit, release
                status TEXT,
                notes TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Milestones Table
            db.run(`CREATE TABLE IF NOT EXISTS milestones (
                id TEXT PRIMARY KEY,
                contractId TEXT,
                title TEXT,
                amount REAL,
                dueDate TEXT,
                status TEXT,
                progress INTEGER
            )`);

            // Disputes Table
            db.run(`CREATE TABLE IF NOT EXISTS disputes (
                id TEXT PRIMARY KEY,
                contractId TEXT,
                title TEXT,
                amount REAL,
                status TEXT,
                action_status TEXT DEFAULT 'Pending',
                meeting_date TEXT,
                dateFiled DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);
            db.run(`ALTER TABLE disputes ADD COLUMN action_status TEXT DEFAULT 'Pending'`, () => { });
            db.run(`ALTER TABLE disputes ADD COLUMN meeting_date TEXT`, () => { });

            // Users Signatures Table
            db.run(`CREATE TABLE IF NOT EXISTS users_signatures (
                uid TEXT PRIMARY KEY,
                signature TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Seed Dummy Data (only if tables are empty)
            db.get("SELECT COUNT(*) AS count FROM contracts", (err, row) => {
                // Commenting out dummy data generation to ensure real data is used for demo
                /*
                if (row.count === 0) { ... }
                */
            });
        });
    }
});

const checkAndSettleContract = (contractId) => {
    db.get(`SELECT SUM(amount) as released FROM funds WHERE contractId = ? AND type = 'release'`, [contractId], (err, releaseRow) => {
        db.get(`SELECT value FROM contracts WHERE id = ?`, [contractId], (err, contract) => {
            if (releaseRow && contract && releaseRow.released >= contract.value) {
                db.run(`UPDATE contracts SET status = 'Settled' WHERE id = ?`, [contractId]);
            }
        });
    });
};

// API Routes

// ---- CONTRACTS ----
app.get('/api/contracts', (req, res) => {
    const { uid, email } = req.query;
    let query = `SELECT * FROM contracts ORDER BY created_at DESC`;
    let params = [];
    if (uid || email) {
        query = `SELECT * FROM contracts WHERE initiator_uid = ? OR LOWER(counterpartyEmail) = LOWER(?) ORDER BY created_at DESC`;
        params = [uid, email];
    }
    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        // Parse JSON content field — SQLite stores it as TEXT
        const parsed = rows.map(row => ({
            ...row,
            content: (() => {
                try { return row.content ? JSON.parse(row.content) : null; }
                catch { return null; }
            })()
        }));
        res.json({ data: parsed });
    });
});

app.post('/api/contracts', (req, res) => {
    const c = req.body;
    const id = c.id || `CTR-NEW-${Date.now().toString().substr(-4)}`;
    const contentStr = c.content
        ? (typeof c.content === 'string' ? c.content : JSON.stringify(c.content))
        : '';
    db.run(
        `INSERT INTO contracts (id, title, description, counterpartyName, counterpartyEmail, currency, value, startDate, endDate, expirationAction, otherExpirationDetails, status, initiator_uid, initiator_email, initiator_name, initiatorRole, initiator_signed, counterparty_signed, content) 
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, c.title, c.description || '', c.counterpartyName, c.counterpartyEmail, c.currency, c.value, c.startDate, c.endDate, c.expirationAction, c.otherExpirationDetails, c.status || 'Draft', c.initiator_uid, c.initiator_email || c.initiatorEmail || '', c.initiator_name || '', c.initiatorRole || 'Payer', 0, 0, contentStr],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            db.get(`SELECT * FROM contracts WHERE id = ?`, [id], (err, row) => {
                if (err || !row) return res.json({ data: row });
                const parsed = { ...row, content: (() => { try { return row.content ? JSON.parse(row.content) : null; } catch { return null; } })() };
                res.json({ data: parsed });
            });
        }
    );
});

app.delete('/api/contracts/:id', (req, res) => {
    db.get(`SELECT SUM(amount) as total FROM funds WHERE contractId = ? AND type = 'deposit'`, [req.params.id], (err, row) => {
        if (row && row.total > 0) {
            return res.status(400).json({ error: "Cannot delete a contract with deposited funds." });
        }
        db.run(`DELETE FROM contracts WHERE id = ?`, [req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

// Update existing contract (content + status + metadata)
app.put('/api/contracts/:id', (req, res) => {
    const c = req.body;
    const contentStr = c.content
        ? (typeof c.content === 'string' ? c.content : JSON.stringify(c.content))
        : null;
    const fields = [];
    const vals = [];
    if (c.title !== undefined) { fields.push('title = ?'); vals.push(c.title); }
    if (c.status !== undefined) { fields.push('status = ?'); vals.push(c.status); }
    if (contentStr !== null) { fields.push('content = ?'); vals.push(contentStr); }
    if (c.value !== undefined) { fields.push('value = ?'); vals.push(c.value); }
    if (c.startDate !== undefined) { fields.push('startDate = ?'); vals.push(c.startDate); }
    if (c.endDate !== undefined) { fields.push('endDate = ?'); vals.push(c.endDate); }
    if (c.initiator_name !== undefined) { fields.push('initiator_name = ?'); vals.push(c.initiator_name); }
    if (c.counterpartyName !== undefined) { fields.push('counterpartyName = ?'); vals.push(c.counterpartyName); }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    db.run(`UPDATE contracts SET ${fields.join(', ')} WHERE id = ?`, vals, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.put('/api/contracts/:id/sign', (req, res) => {
    const { uid, email, sig_url } = req.body;
    db.get(`SELECT * FROM contracts WHERE id = ?`, [req.params.id], (err, contract) => {
        if (err || !contract) return res.status(404).json({ error: "Contract not found" });

        let signedCol = null;
        let sigUrlCol = null;
        if (contract.initiator_uid === uid) {
            signedCol = 'initiator_signed';
            sigUrlCol = 'initiator_sig_url';
        } else if (contract.counterpartyEmail && email && contract.counterpartyEmail.toLowerCase() === email.toLowerCase()) {
            signedCol = 'counterparty_signed';
            sigUrlCol = 'counterparty_sig_url';
        }

        if (!signedCol) return res.status(403).json({ error: "Not a party to this contract" });

        const updateSql = sig_url
            ? `UPDATE contracts SET ${signedCol} = 1, ${sigUrlCol} = ? WHERE id = ?`
            : `UPDATE contracts SET ${signedCol} = 1 WHERE id = ?`;
        const updateParams = sig_url ? [sig_url, req.params.id] : [req.params.id];

        db.run(updateSql, updateParams, function (err) {
            if (err) return res.status(500).json({ error: err.message });
            db.get(`SELECT initiator_signed, counterparty_signed FROM contracts WHERE id = ?`, [req.params.id], (err, row) => {
                if (row && row.initiator_signed && row.counterparty_signed) {
                    db.run(`UPDATE contracts SET status = 'Active' WHERE id = ?`, [req.params.id]);
                }
                res.json({ success: true });
            });
        });
    });
});


// ---- MILESTONES ----
app.get('/api/milestones', (req, res) => {
    const { uid, email } = req.query;
    let query = `SELECT milestones.*, contracts.title as contractName, contracts.initiator_uid, contracts.initiatorRole, contracts.value as contractValue FROM milestones LEFT JOIN contracts ON milestones.contractId = contracts.id`;
    let params = [];
    if (uid || email) {
        query += ` WHERE contracts.initiator_uid = ? OR LOWER(contracts.counterpartyEmail) = LOWER(?)`;
        params = [uid, email];
    }
    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

app.post('/api/milestones', (req, res) => {
    const m = req.body;
    const id = `M-${Date.now().toString().substr(-5)}`;
    db.run(
        `INSERT INTO milestones (id, contractId, title, amount, dueDate, status, progress) VALUES (?,?,?,?,?,?,?)`,
        [id, m.contractId, m.title, m.amount, m.dueDate, 'Pending Approval', 0],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id });
        }
    );
});

app.put('/api/milestones/:id', (req, res) => {
    const { status, progress } = req.body;

    if (status === 'Completed') {
        db.get(`SELECT contractId, amount, title FROM milestones WHERE id = ?`, [req.params.id], (err, row) => {
            if (err || !row) return res.status(404).json({ message: "Milestone not found" });

            db.get(`SELECT SUM(amount) as dep FROM funds WHERE contractId = ? AND type = 'deposit'`, [row.contractId], (err, depRow) => {
                db.get(`SELECT SUM(amount) as rel FROM funds WHERE contractId = ? AND type = 'release'`, [row.contractId], (err, relRow) => {
                    const totalLocked = (depRow?.dep || 0) - (relRow?.rel || 0);

                    if (row.amount > totalLocked) {
                        return res.status(400).json({ message: `Insufficient escrow funds! Please deposit at least $${(row.amount - totalLocked).toLocaleString()} more into the contract.` });
                    }

                    // Proceed with update
                    db.run(`UPDATE milestones SET status = ?, progress = ? WHERE id = ?`, [status, progress, req.params.id], function (err) {
                        if (err) return res.status(500).json({ error: err.message });

                        const fId = `F-${Date.now()}`;
                        db.run(`INSERT INTO funds (id, contractId, amount, type, status, notes) VALUES (?, ?, ?, 'release', 'Settled', ?)`,
                            [fId, row.contractId, row.amount, `Milestone Approved: ${row.title}`],
                            function (err) {
                                checkAndSettleContract(row.contractId);
                                res.json({ success: true, released: row.amount });
                            });
                    });
                });
            });
        });
    } else {
        db.run(`UPDATE milestones SET status = ?, progress = ? WHERE id = ?`, [status, progress, req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    }
});

// ---- DISPUTES ----
app.get('/api/disputes', (req, res) => {
    const { uid, email } = req.query;
    let query = `SELECT disputes.*, contracts.title as contractName FROM disputes LEFT JOIN contracts ON disputes.contractId = contracts.id`;
    let params = [];
    if (uid || email) {
        query += ` WHERE contracts.initiator_uid = ? OR LOWER(contracts.counterpartyEmail) = LOWER(?)`;
        params = [uid, email];
    }
    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

app.post('/api/disputes', (req, res) => {
    const d = req.body;
    const id = `DSP-${Date.now().toString().substr(-5)}`;
    db.run(
        `INSERT INTO disputes (id, contractId, title, amount, status) VALUES (?,?,?,?,?)`,
        [id, d.contractId, d.title, d.amount, 'In Review'],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id });
        }
    );
});

app.put('/api/disputes/:id', (req, res) => {
    const { status, action_status, meeting_date } = req.body;
    let fields = [];
    let vals = [];
    if (status !== undefined) { fields.push('status = ?'); vals.push(status); }
    if (action_status !== undefined) { fields.push('action_status = ?'); vals.push(action_status); }
    if (meeting_date !== undefined) { fields.push('meeting_date = ?'); vals.push(meeting_date); }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });

    vals.push(req.params.id);
    db.run(`UPDATE disputes SET ${fields.join(', ')} WHERE id = ?`, vals, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (action_status === 'Fund Released' || action_status === 'Fund Approved') {
            db.get(`SELECT contractId, amount, title FROM disputes WHERE id = ?`, [req.params.id], (err, dispute) => {
                if (dispute) {
                    const fId = `F-${Date.now().toString().substr(-5)}`;
                    db.run(`INSERT INTO funds (id, contractId, amount, type, status, notes) VALUES (?, ?, ?, 'release', 'Settled', ?)`,
                        [fId, dispute.contractId, dispute.amount, `Dispute Resolution: ${dispute.title}`],
                        function () {
                            checkAndSettleContract(dispute.contractId);
                        }
                    );
                }
            });
        }
        res.json({ success: true });
    });
});

// ---- FUNDS ----
app.get('/api/funds', (req, res) => {
    const { uid, email } = req.query;
    let query = `SELECT contracts.id, contracts.title as name, contracts.counterpartyName as party, contracts.value as originalValue, contracts.status, contracts.initiatorRole, contracts.initiator_uid, contracts.initiator_signed, contracts.counterparty_signed FROM contracts`;
    let params = [];
    if (uid || email) {
        query += ` WHERE initiator_uid = ? OR LOWER(counterpartyEmail) = LOWER(?)`;
        params = [uid, email];
    }

    db.all(query, params, (err, contractsList) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all(`SELECT * FROM funds`, [], (err, fundsList) => {
            if (err) return res.status(500).json({ error: err.message });

            const contractsWithFunds = contractsList.map(c => {
                const cFunds = fundsList.filter(f => f.contractId === c.id);
                const deposited = cFunds.filter(f => f.type === 'deposit').reduce((acc, f) => acc + f.amount, 0);
                const released = cFunds.filter(f => f.type === 'release').reduce((acc, f) => acc + f.amount, 0);
                const locked = Math.max(0, deposited - released);
                return {
                    ...c, deposited: deposited, released, locked,
                    needsSignature: (!c.initiator_signed || !c.counterparty_signed)
                };
            });

            const totalDeposited = fundsList.filter(f => f.type === 'deposit').reduce((acc, f) => acc + f.amount, 0);
            const totalReleased = fundsList.filter(f => f.type === 'release').reduce((acc, f) => acc + f.amount, 0);
            const totalLocked = Math.max(0, totalDeposited - totalReleased);

            res.json({
                stats: { totalDeposited, locked: totalLocked, released: totalReleased },
                contracts: contractsWithFunds
            });
        });
    });
});

app.post('/api/funds/deposit', (req, res) => {
    const { contractId, amount, notes } = req.body;
    db.get(`SELECT value, initiator_signed, counterparty_signed FROM contracts WHERE id = ?`, [contractId], (err, contract) => {
        if (err || !contract) return res.status(404).json({ error: "Contract not found" });
        if (!contract.initiator_signed || !contract.counterparty_signed) {
            return res.status(400).json({ error: "Both parties must sign the document before funds can be deposited." });
        }

        db.get(`SELECT SUM(amount) as deposited FROM funds WHERE contractId = ? AND type = 'deposit'`, [contractId], (err, row) => {
            const currentTotal = row?.deposited || 0;
            if (currentTotal + Number(amount) > contract.value) {
                return res.status(400).json({ error: `Deposit amount exceeds contract value. Remaining balance allowed: $${(contract.value - currentTotal).toLocaleString()}` });
            }

            const id = `F-${Date.now()}`;
            db.run(`INSERT INTO funds (id, contractId, amount, type, status, notes) VALUES (?, ?, ?, 'deposit', 'Settled', ?)`,
                [id, contractId, amount, notes], function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, id });
                });
        });
    });
});

app.post('/api/funds/release', (req, res) => {
    const { contractId, amount, notes } = req.body;
    db.get(`SELECT SUM(amount) as locked FROM funds WHERE contractId = ? AND type = 'deposit'`, [contractId], (err, depositRow) => {
        if (err) return res.status(500).json({ error: err.message });

        db.get(`SELECT SUM(amount) as released FROM funds WHERE contractId = ? AND type = 'release'`, [contractId], (err, releaseRow) => {
            if (err) return res.status(500).json({ error: err.message });

            const totalLocked = (depositRow.locked || 0) - (releaseRow.released || 0);
            if (Number(amount) > totalLocked) {
                return res.status(400).json({ error: "Release amount exceeds available locked funds." });
            }

            const id = `F-${Date.now().toString().substr(-5)}`;
            db.run(`INSERT INTO funds (id, contractId, amount, type, status, notes) VALUES (?, ?, ?, 'release', 'Settled', ?)`,
                [id, contractId, amount, notes],
                function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    checkAndSettleContract(contractId);
                    res.json({ success: true, id });
                }
            );
        });
    });
});

// ---- DASHBOARD ----
app.get('/api/dashboard', (req, res) => {
    const { uid, email } = req.query;
    let contractsQuery = `SELECT * FROM contracts`;
    let params = [];
    if (uid || email) {
        contractsQuery += ` WHERE initiator_uid = ? OR LOWER(counterpartyEmail) = LOWER(?)`;
        params = [uid, email];
    }

    db.all(contractsQuery, params, (err, userContracts) => {
        if (err) return res.status(500).json({ error: err.message });
        const contractIds = userContracts.map(c => c.id);
        const activeContracts = userContracts.filter(c => c.status !== 'Draft' && c.status !== 'Settled').length;

        let fundsQuery = `SELECT amount, type FROM funds`;
        let fundsParams = [];
        if (contractIds.length > 0) {
            fundsQuery += ` WHERE contractId IN (${contractIds.map(() => '?').join(',')})`;
            fundsParams = contractIds;
        } else if (uid || email) {
            // No contracts for user, so no funds
            fundsQuery += ` WHERE 1=0`;
        }

        db.all(fundsQuery, fundsParams, (err, fundsList) => {
            const totalDeposited = fundsList.filter(f => f.type === 'deposit').reduce((acc, f) => acc + f.amount, 0);
            const totalReleased = fundsList.filter(f => f.type === 'release').reduce((acc, f) => acc + f.amount, 0);
            const totalHeld = Math.max(0, totalDeposited - totalReleased);

            let disputesQuery = `SELECT count(*) as count FROM disputes WHERE status != 'Resolved' AND action_status != 'Fund Approved' AND action_status != 'Fund Released' AND action_status != 'Resolved by User'`;
            let disputeParams = [];
            if (contractIds.length > 0) {
                disputesQuery += ` AND contractId IN (${contractIds.map(() => '?').join(',')})`;
                disputeParams = contractIds;
            } else if (uid || email) {
                disputesQuery += ` AND 1=0`;
            }

            db.all(disputesQuery, disputeParams, (err, disputesStats) => {
                const pendingDisputes = disputesStats[0].count;

                let txQuery = `SELECT funds.*, contracts.counterpartyName as party FROM funds LEFT JOIN contracts ON funds.contractId = contracts.id`;
                let txParams = [];
                if (contractIds.length > 0) {
                    txQuery += ` WHERE funds.contractId IN (${contractIds.map(() => '?').join(',')})`;
                    txParams = contractIds;
                } else if (uid || email) {
                    txQuery += ` WHERE 1=0`;
                }
                txQuery += ` ORDER BY funds.created_at DESC LIMIT 5`;

                db.all(txQuery, txParams, (err, recentFunds) => {
                    const transactions = recentFunds.map(f => ({
                        id: f.id,
                        party: f.party || 'System',
                        amount: '$' + f.amount.toLocaleString(undefined, { minimumFractionDigits: 2 }),
                        status: f.type === 'deposit' ? 'Funded' : 'Released',
                        date: new Date(f.created_at).toLocaleDateString(),
                        statusColor: f.type === 'deposit' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-blue-50 text-blue-700 border border-blue-100'
                    }));

                    let notifQuery = `SELECT * FROM disputes`;
                    let notifParams = [];
                    if (contractIds.length > 0) {
                        notifQuery += ` WHERE contractId IN (${contractIds.map(() => '?').join(',')})`;
                        notifParams = contractIds;
                    } else if (uid || email) {
                        notifQuery += ` WHERE 1=0`;
                    }
                    notifQuery += ` ORDER BY dateFiled DESC LIMIT 3`;

                    db.all(notifQuery, notifParams, (err, recentDisputes) => {
                        const notifications = recentDisputes.map(d => ({
                            title: `Dispute: ${d.title}`,
                            time: new Date(d.dateFiled).toLocaleDateString(),
                            dot: d.status === 'Resolved' ? 'bg-emerald-400' : 'bg-red-400'
                        }));

                        res.json({
                            stats: {
                                totalHeld,
                                activeContracts,
                                fundsReleased: totalReleased,
                                pendingDisputes
                            },
                            transactions,
                            notifications
                        });
                    });
                });
            });
        });
    });
});

// ---- DIGITAL SIGNATURES ----
app.get('/api/signatures/:uid', (req, res) => {
    db.get(`SELECT signature FROM users_signatures WHERE uid = ?`, [req.params.uid], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "Signature not found" });
        res.json({ signature: row.signature });
    });
});

app.post('/api/signatures', (req, res) => {
    const { uid, signature } = req.body;
    db.run(
        `INSERT INTO users_signatures (uid, signature) VALUES (?, ?) 
         ON CONFLICT(uid) DO UPDATE SET signature=excluded.signature`,
        [uid, signature],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

app.listen(port, () => {
    console.log(`Backend server running on http://localhost:${port}`);
});
