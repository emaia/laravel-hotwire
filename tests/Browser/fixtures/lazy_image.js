import { Application } from "@hotwired/stimulus";
import * as Turbo from "@hotwired/turbo";
import { installSnapshotNormalization } from "../../../resources/js/controllers/_snapshot.js";
import Dropdown from "../../../resources/js/controllers/dropdown_controller.js";
import ImageViewer from "../../../resources/js/controllers/image_viewer_controller.js";
import LazyImage from "../../../resources/js/controllers/lazy_image_controller.js";
import Modal from "../../../resources/js/controllers/modal_controller.js";

installSnapshotNormalization(document);
window.Turbo = Turbo;
window.app = Application.start();
window.app.register("dropdown", Dropdown);
window.app.register("image-viewer", ImageViewer);
window.app.register("lazy-image", LazyImage);
window.app.register("modal", Modal);
