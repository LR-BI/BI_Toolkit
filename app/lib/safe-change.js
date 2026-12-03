// Safe Change Script: preview, backup, transaction, row-count check, log and undo for live data changes.
// c: { op, db, tbl, keys[], set[], joins, where, cols[], src, skipEx, allCols[], exp, reason, bak, log, title, who, hdr, stamp }
/* eslint-disable no-useless-escape */
function pad(n) { return ("0" + n).slice(-2); }
function newStamp() { var d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "_" + pad(d.getHours()) + pad(d.getMinutes()); }
function list(s) { return String(s || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
function lit(s) { return "N'" + String(s).replace(/'/g, "''") + "'"; }
function shortName(t) { return t.split(".").pop().replace(/[\[\]]/g, ""); }
function ind(s, n) { var p = " ".repeat(n); return s.split("\n").map(function (l) { return l ? p + l : l; }).join("\n"); }
function noteDate() { var d = new Date(); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + String(d.getFullYear()).slice(2); }

function bakTable(c) { return c.bak + shortName(c.tbl || "TABLE").toUpperCase() + (c.op === "INSERT" ? "_NEW_" : c.op === "DELETE" ? "_DEL_" : "_UPD_") + c.stamp; }
function warnings(c) {
  var w = [];
  if (!c.tbl) w.push(["bad", "Enter the table."]);
  if (!c.keys.length) w.push(["bad", "Enter the key column(s); the backup and undo match rows on them."]);
  if (c.op !== "INSERT" && !c.where) w.push(["bad", "No WHERE: this would change every row in " + (c.tbl || "the table") + ". The script refuses to run without one."]);
  if (c.op === "UPDATE" && !c.set.length) w.push(["bad", "Add at least one COLUMN = value line."]);
  if (c.op === "UPDATE" && c.set.some(function (l) { return !/^[\w.\[\]]+\s*=/.test(l); })) w.push(["bad", "Each change line should look like COLUMN = value."]);
  if (c.op === "UPDATE" && c.set.some(function (l) { var col = l.split("=")[0].trim().replace(/^t\./i, "").toUpperCase(); return c.keys.some(function (k) { return k.toUpperCase().replace(/^t\./i, "") === col; }); })) w.push(["bad", "You're changing a key column. The undo matches on keys, so pick keys that don't change (e.g. the ID)."]);
  if (c.op === "INSERT" && (!c.cols.length || !c.src)) w.push(["bad", "List the columns and write the SELECT that returns the new rows."]);
  if (c.op === "INSERT" && c.keys.some(function (k) { return c.cols.map(function (x) { return x.toUpperCase(); }).indexOf(k.toUpperCase()) < 0; })) w.push(["bad", "For INSERT, the key columns must be among the inserted columns (used to skip duplicates and to undo)."]);
  if (c.exp === null) w.push(["warn", "Set Expected rows from the preview. Until you do, the script stops before changing anything."]);
  if (c.joins && c.op !== "INSERT") w.push(["warn", "With joins, check the preview has one row per key: if a row matches twice, the change and the count can differ."]);
  if (!c.reason) w.push(["warn", "Add a reason or ticket so the log says why."]);
  if (c.op === "DELETE" && !c.allCols.length) w.push(["warn", "Undo for DELETE uses INSERT … SELECT *. If the table has an IDENTITY or computed column, list all columns so the undo can be exact."]);
  return w;
}
function header(c, what) {
  if (!c.hdr) return "";
  var W = 150, title = c.title || ("Safe change: " + c.op + " " + (c.tbl || "table"));
  return "/*" + "=".repeat(W - 2) + "\n" + " ".repeat(52) + title + "\n\n" + c.who + " - " + what + " | " + noteDate() + "\n\n" +
    "Dry run by default: set @Commit = 1 to keep the change. Backup: " + bakTable(c) + (c.reason ? "\nReason: " + c.reason : "") + "\n\n" + "=".repeat(W) + "*/\n\n";
}
function useDb(c) { return c.db ? "USE " + (/^\[/.test(c.db) ? c.db : "[" + c.db + "]") + ";\nGO\n\n" : ""; }
function keyJoin(c, a, b) { return c.keys.map(function (k) { var kk = k.replace(/^t\./i, ""); return a + "." + kk + " = " + b + "." + kk; }).join(" AND "); }
function qcol(col) { return /^t\./i.test(col) ? col : "t." + col; }

function changeScript(c) {
  var B = bakTable(c), T = c.tbl || "dbo.TABLE", L = [], from = "FROM " + T + " t" + (c.joins ? "\n" + c.joins : "") + "\nWHERE " + (c.where || "1 = 0 /* add a WHERE */");
  var what = c.op === "UPDATE" ? "UPDATE " + T + ": " + c.set.join(", ") : c.op === "DELETE" ? "DELETE from " + T : "INSERT into " + T + " (" + c.cols.join(", ") + ")";
  L.push(header(c, what) + useDb(c) + "SET XACT_ABORT ON;   -- any error rolls the whole thing back\nSET NOCOUNT ON;\n");
  L.push("DECLARE @Commit   bit           = 0;     -- 0 = dry run (rolls back). Set to 1 to keep the change.");
  L.push("DECLARE @Expected int           = " + (c.exp === null ? "NULL;  -- put the row count from the preview here" : c.exp + ";") );
  L.push("DECLARE @Reason   nvarchar(400) = " + lit(c.reason || "") + ";");
  L.push("DECLARE @Rows     int, @Msg nvarchar(2048);\n");
  // preview
  L.push("------------------------------------------------------------------\n-- 1. Preview: the rows this will " + (c.op === "INSERT" ? "add" : "change") + " (run on its own first)\n------------------------------------------------------------------");
  if (c.op === "UPDATE") {
    L.push("SELECT " + c.keys.map(qcol).join(", ") + ",\n" + c.set.map(function (l) { var p = l.split("="), col = p.shift().trim(), val = p.join("=").trim(), bare = col.replace(/^t\./i, ""); return "       " + qcol(col) + " AS [" + bare + " now], " + val + " AS [" + bare + " new]"; }).join(",\n") + "\n" + from + ";\n");
  } else if (c.op === "DELETE") {
    L.push("SELECT t.*\n" + from + ";\n");
  } else {
    L.push(insertSource(c, T) + ";\n");
  }
  L.push("IF @Expected IS NULL\nBEGIN\n    PRINT 'Run the preview above, then set @Expected to its row count. Nothing has been changed.';\n    RETURN;\nEND;\n");
  L.push("BEGIN TRY\n    BEGIN TRANSACTION;\n");
  if (c.op === "INSERT") {
    L.push("    -- 2. Stage the new rows. This table is also what the undo deletes.");
    L.push(ind("SELECT s.*\nINTO " + B + "\nFROM (\n" + ind(c.src, 4) + "\n) s" + (c.skipEx ? "\nWHERE NOT EXISTS (SELECT 1 FROM " + T + " t WHERE " + keyJoin(c, "t", "s") + ")" : "") + ";", 4));
  } else {
    L.push("    -- 2. Back up the rows before touching them");
    L.push(ind("SELECT t.*\nINTO " + B + "\n" + from + ";", 4));
  }
  L.push("    CREATE CLUSTERED INDEX IX_" + shortName(B) + " ON " + B + " (" + c.keys.map(function (k) { return k.replace(/^t\./i, ""); }).join(", ") + ");\n");
  L.push("    -- 3. Make the change");
  if (c.op === "UPDATE") L.push(ind("UPDATE t\nSET " + c.set.map(function (l) { var p = l.split("="), col = p.shift().trim(); return qcol(col) + " = " + p.join("=").trim(); }).join(",\n    ") + "\n" + from + ";", 4));
  else if (c.op === "DELETE") L.push(ind("DELETE t\n" + from + ";", 4));
  else L.push(ind("INSERT INTO " + T + " (" + c.cols.join(", ") + ")\nSELECT " + c.cols.join(", ") + "\nFROM " + B + ";", 4));
  L.push("    SET @Rows = @@ROWCOUNT;\n");
  L.push("    -- 4. Check the count, and refuse if it's not what you expected");
  L.push("    IF @Rows <> @Expected\n    BEGIN\n        SET @Msg = CONCAT('Expected ', @Expected, ' rows but ', @Rows, ' would change. Rolled back; nothing kept.');\n        THROW 50001, @Msg, 1;\n    END;\n");
  L.push("    -- 5. Keep it, or roll back (dry run)\n    IF @Commit = 1\n    BEGIN\n        COMMIT TRANSACTION;\n        PRINT CONCAT('Done: ', @Rows, ' rows " + (c.op === "UPDATE" ? "updated" : c.op === "DELETE" ? "deleted" : "inserted") + ". Backup: " + B + "');\n    END\n    ELSE\n    BEGIN\n        ROLLBACK TRANSACTION;\n        PRINT CONCAT('Dry run OK: ', @Rows, ' rows would " + (c.op === "UPDATE" ? "change" : c.op === "DELETE" ? "be deleted" : "be added") + ". Nothing kept. Set @Commit = 1 and run again.');\n    END;\n");
  L.push("    -- 6. Log the run (dry runs too)\n    IF OBJECT_ID(" + lit(c.log) + ") IS NOT NULL\n        INSERT INTO " + c.log + " (RunAt, RunBy, TableName, Action, RowsExpected, RowsAffected, BackupTable, Committed, Reason)\n        VALUES (SYSDATETIME(), SUSER_SNAME(), " + lit(T) + ", " + lit(c.op) + ", @Expected, @Rows, " + "CASE WHEN @Commit = 1 THEN " + lit(B) + " END" + ", @Commit, @Reason);");
  L.push("END TRY\nBEGIN CATCH\n    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;\n    THROW;\nEND CATCH;");
  return L.join("\n");
}
function insertSource(c, T) {
  return "SELECT s.*\nFROM (\n" + ind(c.src, 4) + "\n) s" + (c.skipEx ? "\nWHERE NOT EXISTS (SELECT 1 FROM " + T + " t WHERE " + keyJoin(c, "t", "s") + ")" : "");
}
function undoScript(c) {
  var B = bakTable(c), T = c.tbl || "dbo.TABLE", L = [];
  L.push(header(c, "UNDO of " + c.op + " on " + T + " using " + B) + useDb(c) + "SET XACT_ABORT ON;\nSET NOCOUNT ON;\n");
  L.push("DECLARE @Commit bit = 0;   -- 0 = dry run. Set to 1 to keep the undo.\nDECLARE @Rows int, @Want int, @Msg nvarchar(2048);\n");
  L.push("SELECT @Want = COUNT(*) FROM " + B + ";   -- rows saved by the original run\n");
  L.push("BEGIN TRY\n    BEGIN TRANSACTION;\n");
  if (c.op === "UPDATE") {
    var cols = c.set.map(function (l) { return l.split("=")[0].trim().replace(/^t\./i, ""); });
    L.push("    -- Put the old values back from the backup");
    L.push(ind("UPDATE t\nSET " + cols.map(function (col) { return "t." + col + " = b." + col; }).join(",\n    ") + "\nFROM " + T + " t\nINNER JOIN " + B + " b ON " + keyJoin(c, "t", "b") + ";", 4));
  } else if (c.op === "DELETE") {
    L.push("    -- Re-insert the deleted rows from the backup");
    if (c.allCols.length) L.push(ind("-- SET IDENTITY_INSERT " + T + " ON;   -- only if one of the columns is an IDENTITY\nINSERT INTO " + T + " (" + c.allCols.join(", ") + ")\nSELECT " + c.allCols.join(", ") + "\nFROM " + B + ";\n-- SET IDENTITY_INSERT " + T + " OFF;", 4));
    else L.push(ind("-- Same column order as the table. If it has an IDENTITY column, list the columns and use SET IDENTITY_INSERT ON.\nINSERT INTO " + T + "\nSELECT *\nFROM " + B + ";", 4));
  } else {
    L.push("    -- Delete the rows that were added (matched on the key columns)");
    L.push(ind("DELETE t\nFROM " + T + " t\nINNER JOIN " + B + " b ON " + keyJoin(c, "t", "b") + ";", 4));
  }
  L.push("    SET @Rows = @@ROWCOUNT;\n");
  L.push("    IF @Rows <> @Want\n    BEGIN\n        SET @Msg = CONCAT('Backup has ', @Want, ' rows but ', @Rows, ' were matched. Rolled back.');\n        THROW 50002, @Msg, 1;\n    END;\n");
  L.push("    IF @Commit = 1 BEGIN COMMIT TRANSACTION; PRINT CONCAT('Undone: ', @Rows, ' rows.'); END\n    ELSE BEGIN ROLLBACK TRANSACTION; PRINT CONCAT('Dry run OK: ', @Rows, ' rows would be put back. Set @Commit = 1 to keep.'); END;\n");
  L.push("    IF OBJECT_ID(" + lit(c.log) + ") IS NOT NULL\n        INSERT INTO " + c.log + " (RunAt, RunBy, TableName, Action, RowsExpected, RowsAffected, BackupTable, Committed, Reason)\n        VALUES (SYSDATETIME(), SUSER_SNAME(), " + lit(T) + ", 'UNDO', @Want, @Rows, " + lit(B) + ", @Commit, " + lit("Undo: " + (c.reason || "")) + ");");
  L.push("END TRY\nBEGIN CATCH\n    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;\n    THROW;\nEND CATCH;");
  L.push("\n-- When you're sure the change is right (e.g. after a month), tidy up:\n-- DROP TABLE " + B + ";");
  return L.join("\n");
}
function setupScript(c) {
  var t = c.log, nm = shortName(t);
  return useDb(c) + "-- Run once per database. Creates the log every Safe Change script writes to.\nIF OBJECT_ID(" + lit(t) + ") IS NULL\nBEGIN\n    CREATE TABLE " + t + " (\n        LogID        int IDENTITY(1,1) NOT NULL CONSTRAINT PK_" + nm + " PRIMARY KEY,\n        RunAt        datetime2(0)  NOT NULL,\n        RunBy        sysname       NOT NULL,\n        TableName    nvarchar(256) NOT NULL,\n        Action       varchar(10)   NOT NULL,   -- UPDATE / DELETE / INSERT / UNDO\n        RowsExpected int           NULL,\n        RowsAffected int           NULL,\n        BackupTable  nvarchar(256) NULL,      -- only filled in when the change was kept\n        Committed    bit           NOT NULL,  -- 0 = dry run\n        Reason       nvarchar(400) NULL\n    );\n    CREATE INDEX IX_" + nm + "_Table ON " + t + " (TableName, RunAt);\nEND;\n\n-- What's been changed recently\nSELECT TOP 50 * FROM " + t + " ORDER BY RunAt DESC;\n\n-- Backup tables still around (oldest first)\nSELECT s.name + '.' + o.name AS BackupTable, o.create_date\nFROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id\nWHERE o.type = 'U' AND o.name LIKE " + lit(shortName(c.bak) + "%") + "\nORDER BY o.create_date;";
}
function checklist(c) {
  return ["Before running " + c.op + " on " + (c.tbl || "the table") + ":", "",
    "[ ] Right server and database (USE " + (c.db || "…") + ")",
    "[ ] Ran the preview on its own; it returned " + (c.exp === null ? "__" : c.exp) + " rows and they're the right ones",
    "[ ] Each key value appears once in the preview (no duplicates from joins)",
    "[ ] Ran the whole script as a dry run (@Commit = 0): message says 'Dry run OK'",
    "[ ] Saved the undo script next to the change script",
    "[ ] Set @Commit = 1 and ran it once",
    "[ ] Checked the log: SELECT TOP 5 * FROM " + c.log + " ORDER BY RunAt DESC",
    "[ ] Spot-checked the changed rows / the screen or report that uses them",
    "[ ] Noted the backup table name: " + bakTable(c), "",
    "If anything looks wrong: run the Undo script (dry run first, then @Commit = 1)."].join("\n");
}

export { newStamp, list, shortName, bakTable, warnings, changeScript, undoScript, setupScript, checklist };
