<?php
/**
 * Portal helper: when "Show All Project" opens this folder,
 * bounce into the Node.js Moyun app (cPanel Application URL).
 *
 * Set Application URL path to: moyun
 * Then BASE_PATH=/moyun and PUBLIC_BASE_URL=.../moyun
 */
header('Location: /moyun', true, 302);
exit;
