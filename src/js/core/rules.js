"use strict";
/* ============ RIDER CONSTANTS (automatic from CC) ============ */
function rules(cc){
  const toll=cc>=400;
  return {toll,rf:cc>=400?1.25:1.4,spd:cc>=400?55:cc>=200?45:40};
}
