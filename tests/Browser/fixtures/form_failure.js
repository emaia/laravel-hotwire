import "@hotwired/turbo";
import { Application } from "@hotwired/stimulus";
import SubmitFailure from "../../../resources/js/controllers/submit_failure_controller.js";

window.app = Application.start();
window.app.register("submit-failure", SubmitFailure);
