// Production always uses Supabase. Never write SQLite on a function filesystem.
module.exports = require("../server")(null);
