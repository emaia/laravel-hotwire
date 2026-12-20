import "@hotwired/turbo";
import { Application } from "@hotwired/stimulus";
import KeepFocus from "../../../resources/js/controllers/turbo/keep_focus_controller.js";
import ScrollTop from "../../../resources/js/controllers/turbo/scroll_top_controller.js";
import LoadingState from "../../../resources/js/controllers/turbo/loading_state_controller.js";

window.app = Application.start();
window.app.register("turbo--keep-focus", KeepFocus);
window.app.register("turbo--scroll-top", ScrollTop);
window.app.register("turbo--loading-state", LoadingState);
