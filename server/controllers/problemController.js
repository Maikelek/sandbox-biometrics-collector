const db = require("../db");
const { toPositiveInt } = require("../security");
const { loadAccessContext, accessForProblem } = require("../biometrics/accessContext");
const { MIN_CALIBRATION_SAMPLES, MIN_CALIBRATION_KEYSTROKES } = require("../biometrics/constants");

const getUserProblems = async (req, res) => {
    const userId = req.session.user.id;
    const page = toPositiveInt(req.query.page);
    const limit = 8;
    const offset = (page - 1) * limit;

    const problemsQuery = `
        SELECT 
            problems.id,
            problems.name, 
            problems.difficulty, 
            problems.collects_biometrics,
            problems.is_calibration,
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

            Promise.all([
                loadAccessContext(userId),
                db.execute(
                    `SELECT 1 FROM typing_reviews r
                     JOIN typing_samples s ON s.id = r.sample_id
                     WHERE s.user_id = ? AND r.status = 'retest_pending'
                     LIMIT 1`,
                    [userId]
                ),
            ]).then(([ctx, retestRows]) => {
                const problems = problemsResult.map(({ collects_biometrics, is_calibration, ...rest }) => {
                    const access = accessForProblem(ctx, { id: rest.id, collects_biometrics, is_calibration });
                    return {
                        ...rest,
                        collects: Boolean(collects_biometrics),
                        isCalibration: Boolean(is_calibration),
                        locked: !access.allowed,
                        lockReason: access.reason,
                    };
                });

                res.status(200).json({
                    total,
                    problems,
                    done: [...ctx.solvedIds],
                    calibration: {
                        done: ctx.calibrationCount,
                        required: MIN_CALIBRATION_SAMPLES,
                        keystrokes: ctx.calibrationKeystrokes,
                        requiredKeystrokes: MIN_CALIBRATION_KEYSTROKES,
                    },
                    retestPending: retestRows.length > 0,
                });
            }).catch((accessErr) => {
                console.error("Error loading access context:", accessErr);
                res.status(500).json({ message: "Database error" });
            });
        });
    });
};

const getProblemWithExamples = async (req, res) => {
  const problemId = req.params.problemId;
  const lang = req.query.lang;

  const problemQuerySK = `
    SELECT
      problems.id,
      problems.name AS name,
      problems.difficulty,
      problems.problem,
      problem_details.description,
      problem_details.input,
      problem_details.output,
      starter_code.starter_code_py,
      starter_code.starter_code_java,
      starter_code.starter_code_c
    FROM problems
    JOIN problem_details ON problem_details.id = problems.id
    LEFT JOIN problem_starter_code AS starter_code ON starter_code.problem_id = problems.id
    WHERE problems.id = ?;
  `;

  const problemQueryEN = `
    SELECT
      problems.id,
      problems.name AS name,
      problems.difficulty,
      problems.problem,
      problem_details_en.description,
      problem_details_en.input,
      problem_details_en.output,
      starter_code.starter_code_py,
      starter_code.starter_code_java,
      starter_code.starter_code_c
    FROM problems
    JOIN problem_details_en ON problem_details_en.id = problems.id
    LEFT JOIN problem_starter_code AS starter_code ON starter_code.problem_id = problems.id
    WHERE problems.id = ?;
  `;

  const examplesQuery = `
    SELECT
      example_input AS input,
      example_output AS output
    FROM problem_examples
    WHERE problem_id = ?;
  `;

  try {
    const rows = await db.execute(
      "SELECT id, collects_biometrics, is_calibration FROM problems WHERE id = ?", [problemId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Problem not found" });
    }
    const access = accessForProblem(await loadAccessContext(req.session.user.id), rows[0]);
    if (!access.allowed) {
      return res.status(403).json({ lockReason: access.reason });
    }
  } catch (err) {
    console.error("Error checking problem access:", err);
    return res.status(500).json({ message: "Database error" });
  }

  db.query(lang === "en" ? problemQueryEN : problemQuerySK, [problemId], (err, problemResult) => {
    if (err) {
      console.error("Error loading problem:", err);
      return res.status(500).json({ message: "Database error" });
    }

    if (problemResult.length === 0) {
      return res.status(404).json({ message: "Problem not found" });
    }

    db.query(examplesQuery, [problemId], (err, examplesResult) => {
      if (err) {
        console.error("Error loading examples:", err);
        return res.status(500).json({ message: "Database error" });
      }

      const fullResult = {
        ...problemResult[0],
        examples: examplesResult
      };

      res.status(200).json(fullResult);
    });
  });
};


module.exports = {
    getUserProblems,
    getProblemWithExamples
};
