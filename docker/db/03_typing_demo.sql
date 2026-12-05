SET NAMES utf8mb4;

INSERT IGNORE INTO problems (id, name, problem, difficulty, collects_biometrics, is_calibration) VALUES
  (3, 'Count vowels', 'count_vowels', 'Easy', 1, 1),
  (4, 'Count divisors', 'count_divisors', 'Easy', 1, 1),
  (5, 'Grade letter', 'grade_letter', 'Easy', 1, 1),
  (6, 'Largest of three', 'max_of_three', 'Easy', 0, 0);

INSERT IGNORE INTO problem_details (id, description, input, output) VALUES
  (3, 'Napíš funkciu count_vowels(s), ktorá vráti počet samohlások (a, e, i, o, u) v reťazci s. Veľké a malé písmená sa počítajú rovnako. Použi cyklus a podmienku.', 'Reťazec s', 'Počet samohlások'),
  (4, 'Napíš funkciu count_divisors(n), ktorá vráti počet všetkých kladných deliteľov čísla n (vrátane 1 a n). Použi cyklus od 1 po n.', 'Celé číslo n (n >= 1)', 'Počet deliteľov'),
  (5, 'Napíš funkciu grade_letter(score), ktorá podľa bodov vráti známku: "A" pre 90 a viac, "B" pre 80 a viac, "C" pre 70 a viac, "D" pre 60 a viac, inak "F".', 'Celé číslo score (0 až 100)', 'Jedno písmeno: A, B, C, D alebo F'),
  (6, 'Napíš funkciu max_of_three(a, b, c), ktorá vráti najväčšie z troch čísel.', 'Tri celé čísla a, b, c', 'Najväčšie z nich');

INSERT IGNORE INTO problem_details_en (id, description, input, output) VALUES
  (3, 'Write a function count_vowels(s) that returns the number of vowels (a, e, i, o, u) in the string s. Upper and lower case count the same. Use a loop and a condition.', 'A string s', 'The number of vowels'),
  (4, 'Write a function count_divisors(n) that returns how many positive divisors n has (including 1 and n). Use a loop from 1 to n.', 'An integer n (n >= 1)', 'The number of divisors'),
  (5, 'Write a function grade_letter(score) that returns a letter grade: "A" for 90 and above, "B" for 80 and above, "C" for 70 and above, "D" for 60 and above, otherwise "F".', 'An integer score (0 to 100)', 'One letter: A, B, C, D or F'),
  (6, 'Write a function max_of_three(a, b, c) that returns the largest of the three numbers.', 'Three integers a, b, c', 'The largest one');

INSERT INTO problem_examples (problem_id, example_input, example_output)
SELECT v.pid, v.ei, v.eo FROM (
  SELECT 3 AS pid, 'Education' AS ei, '5' AS eo
  UNION ALL SELECT 4, '12', '6'
  UNION ALL SELECT 5, '85', 'B'
  UNION ALL SELECT 6, '3 9 4', '9'
) v
WHERE NOT EXISTS (SELECT 1 FROM problem_examples e WHERE e.problem_id = v.pid);

INSERT IGNORE INTO problem_starter_code (problem_id, starter_code_py, starter_code_java, starter_code_c) VALUES
  (3, 'def count_vowels(s):\n    # your code here\n    pass\n', NULL, NULL),
  (4, 'def count_divisors(n):\n    # your code here\n    pass\n', NULL, NULL),
  (5, 'def grade_letter(score):\n    # your code here\n    pass\n', NULL, NULL),
  (6, 'def max_of_three(a, b, c):\n    # your code here\n    pass\n', NULL, NULL);

INSERT IGNORE INTO problem_tags (problem_id, tag_id) VALUES (3, 2), (3, 3), (4, 1), (4, 3), (5, 1), (6, 1);
