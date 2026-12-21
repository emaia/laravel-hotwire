import "@hotwired/turbo";
import { Application } from "@hotwired/stimulus";
import Repeater from "../../../resources/js/controllers/repeater_controller.js";
import UnsavedChanges from "../../../resources/js/controllers/unsaved_changes_controller.js";

window.app = Application.start();
window.app.register("repeater", Repeater);
window.app.register("unsaved-changes", UnsavedChanges);
