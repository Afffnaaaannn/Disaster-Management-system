const sql = require('mssql/msnodesqlv8');

// const config = {
//   connectionString: 'Driver={ODBC Driver 18 for SQL Server};Server=.\\SQLEXPRESS;Database=SwiftDB;Trusted_Connection=yes;TrustServerCertificate=yes;',
// };

// Below working for Rayyan
const config = {
  connectionString: 'Driver={ODBC Driver 17 for SQL Server};Server=localhost;Database=SWIFTDB;Trusted_Connection=Yes;TrustServerCertificate=Yes;Encrypt=No;',
};

const pool = new sql.ConnectionPool(config);
const poolConnect = pool.connect();

pool.on('error', (err) => console.error('SQL Pool Error:', err));

async function query(queryStr, params = {}) {
  await poolConnect;
  const request = pool.request();
  Object.entries(params).forEach(([key, val]) => request.input(key, val));
  return request.query(queryStr);
}

// Like query(), but sets SESSION_CONTEXT before executing so that SQL Server
// Row-Level Security predicates (fn_rls_transactions, fn_rls_audit_logs) can
// filter rows based on the calling user's id and role.
async function queryWithContext(queryStr, params = {}, userId = null, userRole = null) {
  await poolConnect;
  const request = pool.request();

  let preamble = '';
  if (userId && userRole) {
    request.input('_ctx_uid',  userId);
    request.input('_ctx_role', userRole);
    // Both EXEC calls run on the same connection as the main query — the
    // context they set is visible to the RLS predicate functions below.
    preamble =
      `EXEC sys.sp_set_session_context @key = N'user_id',   @value = @_ctx_uid,  @read_only = 0;\n` +
      `EXEC sys.sp_set_session_context @key = N'user_role', @value = @_ctx_role, @read_only = 0;\n`;
  }

  Object.entries(params).forEach(([key, val]) => request.input(key, val));
  return request.query(preamble + queryStr);
}

module.exports = { sql, pool, poolConnect, query, queryWithContext };