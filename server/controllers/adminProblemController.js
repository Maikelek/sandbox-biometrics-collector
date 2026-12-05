const db = require("../db");
const fs = require('fs');
const path = require('path');
const { PROBLEM_NAME_REGEX, toPositiveInt } = require("../security");
const { resolveTaskFlags, CREATE_DEFAULTS } = require("../biometrics/taskFlags");

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const TESTCASE_DIR = path.join(__dirname, "..", "testcases");
const testcasePath = (problemName) => path.join(TESTCASE_DIR, `${problemName}.json`);

const validateTestcaseDocument = (doc) => {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return "Root must be an object";
  if (!Array.isArray(doc.tests)) return "\"tests\" must be an array";
  for (const [i, test] of doc.tests.entries()) {
    if (!test || typeof test !== 'object' || !('input' in test) || !('expected' in test)) {
      return `Test #${i + 1} must have "input" and "expected"`;
    }
  }
  return null;
};

const getTestcaseByProblemId = (req, res) => {
  const id = req.params.id;

  if (!id) {
    return res.status(400).json({ error: "Missing problem ID" });
  }

  db.query("SELECT problem FROM problems WHERE id = ?", [id], (err, results) => {
    if (err) {
      console.error("Database error:", err);
      return res.status(500).json({ error: "Database error" });
    }

    if (results.length === 0) {
      return res.status(404).json({ error: "Problem not found in database" });
    }

    const problemFile = results[0].problem;

    if (!problemFile || !PROBLEM_NAME_REGEX.test(problemFile)) {
      return res.status(400).json({ error: "Invalid problem filename" });
    }

    const filePath = testcasePath(problemFile);

    fs.readFile(filePath, "utf8", (err, data) => {
      if (err) {
        console.error(`Failed to read file ${problemFile}.json:`, err);
        return res.status(404).json({ error: "Testcase file not found" });
      }

      return res.json({ content: data });
    });
  });
};

const updateTestcaseByProblemId = (req, res) => {
  const id = req.params.id;
  const { content } = req.body;

  if (!id || typeof content !== 'string' || !content) {
    return res.status(400).json({ error: "Missing problem ID or content" });
  }

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    return res.status(400).json({ error: `Invalid JSON: ${e.message}` });
  }
  const shapeError = validateTestcaseDocument(parsed);
  if (shapeError) {
    return res.status(400).json({ error: shapeError });
  }

  db.query("SELECT problem FROM problems WHERE id = ?", [id], (err, results) => {
    if (err) {
      console.error("Database error:", err);
      return res.status(500).json({ error: "Database error" });
    }

    if (results.length === 0) {
      return res.status(404).json({ error: "Problem not found in database" });
    }

    const fileName = results[0].problem;

    if (!fileName || !PROBLEM_NAME_REGEX.test(fileName)) {
      return res.status(400).json({ error: "Invalid problem filename" });
    }

    const filePath = testcasePath(fileName);

    fs.writeFile(filePath, JSON.stringify(parsed, null, 2), "utf8", (err) => {
      if (err) {
        console.error("Error saving testcase file:", err);
        return res.status(500).json({ error: "Failed to save file" });
      }

      return res.json({ success: true });
    });
  });
};

const getAllProblems = (req, res) => {
  const page = toPositiveInt(req.query.page);
  const limit = 8;
  const offset = (page - 1) * limit;

  const problemsQuery = `
    SELECT 
      problems.id,
      problems.name, 
      problems.difficulty, 
      problems.collects_biometrics AS collects,
      problems.is_calibration AS isCalibration,
      IFNULL(GROUP_CONCAT(tags.name ORDER BY tags.name SEPARATOR ', '), '') AS tags
    FROM problems
    LEFT JOIN problem_tags ON problems.id = problem_tags.problem_id
    LEFT JOIN tags ON tags.id = problem_tags.tag_id
    GROUP BY problems.id
    LIMIT ? OFFSET ?;
  `;

  const countQuery = `
    SELECT COUNT(DISTINCT problems.id) AS total 
    FROM problems
    LEFT JOIN problem_tags ON problems.id = problem_tags.problem_id
    LEFT JOIN tags ON tags.id = problem_tags.tag_id;
  `;

  db.query(problemsQuery, [limit, offset], (err, problemsResult) => {
    if (err) {
      console.error("Error loading problems:", err);
      return res.status(500).json({ message: "Database error" });
    }

    db.query(countQuery, (err, countResult) => {
      if (err) {
        console.error("Error loading problems count:", err);
        return res.status(500).json({ message: "Database error" });
      }

      const total = countResult[0].total;

      res.status(200).json({
        problems: problemsResult.map(p => ({ ...p, collects: Boolean(p.collects), isCalibration: Boolean(p.isCalibration) })),
        total,
      });
    });
  });
};

const getProblemById = (req, res) => {
  const problemId = req.params.id;

  if (!problemId) {
    return res.status(400).json({ message: "Missing problem ID" });
  }

  const problemQuery = `
    SELECT
      problems.id,
      problems.name,
      problems.problem,
      problems.difficulty,
      problems.collects_biometrics AS collects,
      problems.is_calibration AS isCalibration,
      problem_details.description AS description_slovak,
      problem_details.input AS input_slovak,
      problem_details.output AS output_slovak,
      problem_details_en.description AS description_english,
      problem_details_en.input AS input_english,
      problem_details_en.output AS output_english,
      problem_examples.example_input,
      problem_examples.example_output,
      problem_starter_code.starter_code_py,
      problem_starter_code.starter_code_java,
      problem_starter_code.starter_code_c,
      GROUP_CONCAT(tags.name SEPARATOR ', ') AS problem_tags
    FROM problems
    LEFT JOIN problem_details ON problems.id = problem_details.id
    LEFT JOIN problem_details_en ON problems.id = problem_details_en.id
    LEFT JOIN problem_examples ON problems.id = problem_examples.problem_id
    LEFT JOIN problem_starter_code ON problems.id = problem_starter_code.problem_id
    LEFT JOIN problem_tags ON problems.id = problem_tags.problem_id
    LEFT JOIN tags ON problem_tags.tag_id = tags.id
    WHERE problems.id = ?
    GROUP BY problems.id, problem_examples.id;
  `;

  const allTagsQuery = `SELECT id, name FROM tags`;
  const problemTagsQuery = `
    SELECT tags.name
    FROM problem_tags
    JOIN tags ON tags.id = problem_tags.tag_id
    WHERE problem_tags.problem_id = ?
  `;

  db.query(problemQuery, [problemId], (err, problemResult) => {
    if (err) {
      console.error("Error fetching problem:", err);
      return res.status(500).json({ message: "Database error" });
    }

    if (problemResult.length === 0) {
      return res.status(404).json({ message: "Problem not found" });
    }

    const problem = { ...problemResult[0] };
    problem.collects = Boolean(problem.collects);
    problem.isCalibration = Boolean(problem.isCalibration);

    db.query(allTagsQuery, (err, allTags) => {
      if (err) {
        console.error("Error fetching all tags:", err);
        return res.status(500).json({ message: "Database error" });
      }

      db.query(problemTagsQuery, [problemId], (err, problemTags) => {
        if (err) {
          console.error("Error fetching problem tags:", err);
          return res.status(500).json({ message: "Database error" });
        }

        res.status(200).json({
          problem,
          allTags,
          selectedTags: problemTags.map(t => t.name),
        });
      });
    });
  });
};

const getAllTags = (req, res) => {
  const allTagsQuery = `SELECT id, name FROM tags`;

  db.query(allTagsQuery, (err, results) => {
    if (err) {
      console.error('Error fetching tags:', err);
      return res.status(500).json({ message: 'Database error fetching tags' });
    }

    return res.status(200).json(results);
  });
};

const parseTags = (problem_tags) =>
  problem_tags ? String(problem_tags).split(',').map(t => t.trim()).filter(Boolean) : [];

const replaceProblemTags = async (query, problemId, tagNames) => {
  await query(`DELETE FROM problem_tags WHERE problem_id = ?`, [problemId]);
  if (tagNames.length === 0) return;
  const tagRows = await query(`SELECT id FROM tags WHERE name IN (?)`, [tagNames]);
  if (tagRows.length === 0) return;
  await query(`INSERT INTO problem_tags (problem_id, tag_id) VALUES ?`, [tagRows.map(t => [problemId, t.id])]);
};

const updateProblem = async (req, res) => {
  const problemId = parseInt(req.params.id, 10);
  const {
    name,
    difficulty,
    description_slovak,
    input_slovak,
    output_slovak,
    description_english,
    input_english,
    output_english,
    example_input,
    example_output,
    starter_code_py,
    starter_code_java,
    starter_code_c,
    problem_tags,
  } = req.body;

  if (!problemId) {
    return res.status(400).json({ message: "Missing problem ID" });
  }
  if (!name || !DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({ message: "Invalid name or difficulty" });
  }

  try {
    await db.transaction(async (query) => {
      const stored = await query(`SELECT collects_biometrics, is_calibration FROM problems WHERE id = ? FOR UPDATE`, [problemId]);
      if (stored.length === 0) {
        const notFound = new Error("Problem not found");
        notFound.status = 404;
        throw notFound;
      }
      const flags = resolveTaskFlags(req.body, {
        collects: Boolean(stored[0].collects_biometrics),
        isCalibration: Boolean(stored[0].is_calibration),
      });
      if (flags.error) {
        const invalid = new Error(flags.error);
        invalid.status = 400;
        throw invalid;
      }
      const updated = await query(`UPDATE problems SET name = ?, difficulty = ?, collects_biometrics = ?, is_calibration = ? WHERE id = ?`,
        [name, difficulty, flags.collects ? 1 : 0, flags.isCalibration ? 1 : 0, problemId]);
      if (updated.affectedRows === 0) {
        const notFound = new Error("Problem not found");
        notFound.status = 404;
        throw notFound;
      }

      await query(
        `INSERT INTO problem_details (id, description, input, output) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE description = VALUES(description), input = VALUES(input), output = VALUES(output)`,
        [problemId, description_slovak, input_slovak, output_slovak]
      );
      await query(
        `INSERT INTO problem_details_en (id, description, input, output) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE description = VALUES(description), input = VALUES(input), output = VALUES(output)`,
        [problemId, description_english, input_english, output_english]
      );

      const examples = await query(`SELECT id FROM problem_examples WHERE problem_id = ? ORDER BY id LIMIT 1`, [problemId]);
      if (examples.length > 0) {
        await query(`UPDATE problem_examples SET example_input = ?, example_output = ? WHERE id = ?`,
          [example_input, example_output, examples[0].id]);
      } else {
        await query(`INSERT INTO problem_examples (problem_id, example_input, example_output) VALUES (?, ?, ?)`,
          [problemId, example_input, example_output]);
      }

      await query(
        `INSERT INTO problem_starter_code (problem_id, starter_code_py, starter_code_java, starter_code_c) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE starter_code_py = VALUES(starter_code_py), starter_code_java = VALUES(starter_code_java), starter_code_c = VALUES(starter_code_c)`,
        [problemId, starter_code_py, starter_code_java, starter_code_c]
      );

      await replaceProblemTags(query, problemId, parseTags(problem_tags));
    });

    return res.status(200).json({ message: 'Problem updated successfully' });
  } catch (err) {
    if (err.status === 404 || err.status === 400) return res.status(err.status).json({ message: err.message });
    console.error('Error updating problem:', err);
    return res.status(500).json({ message: 'Database error updating problem' });
  }
};

const addProblem = async (req, res) => {
  const {
    name,
    problem,
    difficulty,
    description_slovak,
    input_slovak,
    output_slovak,
    description_english,
    input_english,
    output_english,
    example_input,
    example_output,
    starter_code_py,
    starter_code_java,
    starter_code_c,
    problem_tags,
  } = req.body;
  const flags = resolveTaskFlags(req.body, CREATE_DEFAULTS);
  if (flags.error) {
    return res.status(400).json({ message: flags.error });
  }

  if (!name || !DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({ message: "Invalid name or difficulty" });
  }
  if (typeof problem !== 'string' || !PROBLEM_NAME_REGEX.test(problem)) {
    return res.status(400).json({ message: "Function name must be a valid Python identifier (lowercase letters, digits, underscore)" });
  }

  const filePath = testcasePath(problem);
  if (fs.existsSync(filePath)) {
    return res.status(409).json({ message: "Test cases for this function name already exist" });
  }

  let fileCreated = false;
  try {
    await db.transaction(async (query) => {
      const result = await query(`INSERT INTO problems (name, problem, difficulty, collects_biometrics, is_calibration) VALUES (?, ?, ?, ?, ?)`,
        [name, problem, difficulty, flags.collects ? 1 : 0, flags.isCalibration ? 1 : 0]);
      const problemId = result.insertId;

      await query(`INSERT INTO problem_details (id, description, input, output) VALUES (?, ?, ?, ?)`,
        [problemId, description_slovak, input_slovak, output_slovak]);
      await query(`INSERT INTO problem_details_en (id, description, input, output) VALUES (?, ?, ?, ?)`,
        [problemId, description_english, input_english, output_english]);
      await query(`INSERT INTO problem_examples (problem_id, example_input, example_output) VALUES (?, ?, ?)`,
        [problemId, example_input, example_output]);
      await query(`INSERT INTO problem_starter_code (problem_id, starter_code_py, starter_code_java, starter_code_c) VALUES (?, ?, ?, ?)`,
        [problemId, starter_code_py, starter_code_java, starter_code_c]);

      await replaceProblemTags(query, problemId, parseTags(problem_tags));

      await fs.promises.writeFile(filePath, JSON.stringify({ name: problem, tests: [] }, null, 2), { encoding: 'utf8', flag: 'wx' });
      fileCreated = true;
    });

    return res.status(201).json({ message: 'Problem added successfully with testcase file' });
  } catch (err) {
    if (fileCreated) {
      fs.promises.unlink(filePath).catch(() => {});
    }
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'A problem with this function name already exists' });
    }
    console.error('Error adding problem:', err);
    return res.status(500).json({ message: 'Database error inserting problem' });
  }
};

const deleteProblem = async (req, res) => {
  const problemId = parseInt(req.body.id, 10);

  if (!problemId) {
    return res.status(400).json({ message: "Missing problem ID" });
  }

  try {
    let problemName = null;

    await db.transaction(async (query) => {
      const rows = await query("SELECT problem FROM problems WHERE id = ?", [problemId]);
      if (rows.length === 0) {
        const notFound = new Error("Problem not found");
        notFound.status = 404;
        throw notFound;
      }
      problemName = rows[0].problem;

      await query("DELETE FROM problem_starter_code WHERE problem_id = ?", [problemId]);
      await query("DELETE FROM problem_examples WHERE problem_id = ?", [problemId]);
      await query("DELETE FROM problem_details_en WHERE id = ?", [problemId]);
      await query("DELETE FROM problem_details WHERE id = ?", [problemId]);
      await query("DELETE FROM problems WHERE id = ?", [problemId]);
    });

    if (problemName && PROBLEM_NAME_REGEX.test(problemName)) {
      fs.promises.unlink(testcasePath(problemName)).catch(err => {
        if (err.code !== 'ENOENT') console.error('Failed to delete testcase file:', err);
      });
    }

    return res.status(200).json({ message: "Problem deleted successfully" });
  } catch (err) {
    if (err.status === 404) return res.status(404).json({ message: err.message });
    console.error("Error deleting problem:", err);
    return res.status(500).json({ message: "Database error during deletion" });
  }
};


module.exports = {
  getTestcaseByProblemId,
  updateTestcaseByProblemId,
  getAllProblems,
  getProblemById,
  addProblem,
  getAllTags,
  updateProblem,
  deleteProblem
};
