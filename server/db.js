const mysql = require('mysql');
require("dotenv").config();

const pool = mysql.createPool({
    connectionLimit: 10,
    host: process.env.HOST,
    user: process.env.DEV,
    password: process.env.PASSWORD,
    database: process.env.DATABASE
});

pool.getConnection(function(err, connection) {
    if (err) throw err;
    console.log("Succesfully connected to the database!");
    connection.release();
});

process.on('exit', function() {
    pool.end();
});

const execute = (sql, params = []) =>
    new Promise((resolve, reject) => {
        pool.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)));
    });

const transaction = (work) =>
    new Promise((resolve, reject) => {
        pool.getConnection((err, conn) => {
            if (err) return reject(err);

            const query = (sql, params = []) =>
                new Promise((res, rej) => conn.query(sql, params, (e, r) => (e ? rej(e) : res(r))));

            conn.beginTransaction(async (beginErr) => {
                if (beginErr) {
                    conn.release();
                    return reject(beginErr);
                }
                try {
                    const result = await work(query);
                    conn.commit((commitErr) => {
                        if (commitErr) {
                            return conn.rollback(() => {
                                conn.release();
                                reject(commitErr);
                            });
                        }
                        conn.release();
                        resolve(result);
                    });
                } catch (workErr) {
                    conn.rollback(() => {
                        conn.release();
                        reject(workErr);
                    });
                }
            });
        });
    });

pool.execute = execute;
pool.transaction = transaction;

module.exports = pool;
