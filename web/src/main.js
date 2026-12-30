import './common.js';
import './phone.js';
import './carousel.js';
import './moon.js';
import './social.js';
import './review.js';
import './cookies.js';
import { VIDEO } from './config.js';

if (VIDEO) {
  const v = document.getElementById('video');
  v.src = VIDEO;
  document.getElementById('videobox').hidden = false;
}
