import { Application } from "@hotwired/stimulus";
import CopyToClipboard from "../../../resources/js/controllers/copy_to_clipboard_controller.js";
import Tooltip from "../../../resources/js/controllers/tooltip_controller.js";

window.app = Application.start();
window.app.register("copy-to-clipboard", CopyToClipboard);
window.app.register("tooltip", Tooltip);
