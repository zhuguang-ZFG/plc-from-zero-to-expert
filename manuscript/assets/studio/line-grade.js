'use strict';
importScripts('modbus.js','line.js');
self.onmessage=({data})=>{
  try{self.postMessage({checks:LineLab.grade(data.wasm,data.expressions,data.config)});}
  catch(error){self.postMessage({error:error.message});}
};
