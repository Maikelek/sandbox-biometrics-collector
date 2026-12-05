SET NAMES utf8mb4;

INSERT INTO users (user_id, user_name, user_email, user_password, user_consent, user_consent_change_date, user_isValid, user_isAdmin) VALUES
  (1, 'Admin', 'admin@sbc.test', '$2b$10$mvcyIIQMk8z5M9vfwfe4z.egNK/qmdOy7ntlxW0OTfFoFs1s5TYAW', 1, NOW(), 1, 1),
  (2, 'Student', 'student@sbc.test', '$2b$10$gILXkcIfJaGJShAgALdiUuOXoLsViqanCfL9esdCXZwHk.XdvwlwG', 1, NOW(), 1, 0);

INSERT INTO tags (id, name) VALUES (1, 'math'), (2, 'strings'), (3, 'loops');

INSERT INTO problems (id, name, problem, difficulty) VALUES
  (1, 'Sum of 1..n', 'n_sum', 'Easy'),
  (2, 'Palindrome', 'palindrome_string', 'Easy');

INSERT INTO problem_details (id, description, input, output) VALUES
  (1, 'Napíš funkciu n_sum(n), ktorá vráti súčet všetkých celých čísel od 1 po n.', 'Celé číslo n (n >= 1)', 'Súčet 1 + 2 + ... + n'),
  (2, 'Napíš funkciu palindrome_string(s), ktorá vráti True, ak sa reťazec číta rovnako spredu aj zozadu, inak False.', 'Reťazec s', 'True alebo False');

INSERT INTO problem_details_en (id, description, input, output) VALUES
  (1, 'Write a function n_sum(n) that returns the sum of all integers from 1 to n.', 'An integer n (n >= 1)', 'The sum 1 + 2 + ... + n'),
  (2, 'Write a function palindrome_string(s) that returns True if the string reads the same forwards and backwards, otherwise False.', 'A string s', 'True or False');

INSERT INTO problem_examples (problem_id, example_input, example_output) VALUES
  (1, '6', '21'),
  (2, 'radar', 'True');

INSERT INTO problem_starter_code (problem_id, starter_code_py, starter_code_java, starter_code_c) VALUES
  (1, 'def n_sum(n):\n    # your code here\n    pass\n', NULL, NULL),
  (2, 'def palindrome_string(s):\n    # your code here\n    pass\n', NULL, NULL);

INSERT INTO problem_tags (problem_id, tag_id) VALUES (1, 1), (1, 3), (2, 2);
