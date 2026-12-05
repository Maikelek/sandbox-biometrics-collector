const express = require('express');
const router = express.Router(); 
const adminProblemController = require('../controllers/adminProblemController');
const adminUserController = require('../controllers/adminUserController');
const supervisionController = require('../controllers/supervisionController');
const typingReviewController = require('../controllers/typingReviewController');
const {isAdmin} = require('../middleware/protector');

router.route("/users")  
    .get(isAdmin, adminUserController.getAllUsers)
    .post(isAdmin, adminUserController.addUser)
    .delete(isAdmin, adminUserController.deleteUser);

router.route("/user/:id")  
    .get(isAdmin, adminUserController.getUserById)
    .put(isAdmin, adminUserController.updateUser);

router.route("/problems")  
    .get(isAdmin, adminProblemController.getAllProblems)
    .post(isAdmin, adminProblemController.addProblem)
    .delete(isAdmin, adminProblemController.deleteProblem);

router.route("/tags")  
    .get(isAdmin, adminProblemController.getAllTags)

router.route("/problem/:id")
    .get(isAdmin, adminProblemController.getProblemById)
    .put(isAdmin, adminProblemController.updateProblem);

router.route("/problem/testcase/:id")
    .get(isAdmin, adminProblemController.getTestcaseByProblemId)
    .put(isAdmin, adminProblemController.updateTestcaseByProblemId);

router.route("/user/:id/profile")
    .get(isAdmin, typingReviewController.getUserProfile)
    .delete(isAdmin, typingReviewController.deleteUserProfile);

router.route("/reviews")
    .get(isAdmin, typingReviewController.getReviews);

router.route("/review/:id")
    .get(isAdmin, typingReviewController.getReview)
    .put(isAdmin, typingReviewController.decideReview);

router.route("/review/:id/close")
    .put(isAdmin, typingReviewController.closeReview);

router.route("/supervision")
    .post(isAdmin, supervisionController.openSession);

router.route("/supervision/active")
    .get(isAdmin, supervisionController.getActiveSession);

router.route("/supervision/:id")
    .delete(isAdmin, supervisionController.closeSession);

router.route("/supervision/:id/participant/:userId")
    .delete(isAdmin, supervisionController.removeParticipant);

module.exports = router;