import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const workflow = JSON.parse(fs.readFileSync(new URL('../workflow-agente-rag.json', import.meta.url), 'utf8'));
const nodes = new Map(workflow.nodes.map(n => [n.name,n]));
const run = (name, input, origen = {}) => {
  const ctx = {
    $input: {first: () => ({json: input})},
    $execution: {id:'DEMO'},
    $: node => ({first: () => ({json: origen})}),
  };
  const result = new vm.Script('(function(){'+nodes.get(name).parameters.jsCode+'})()').runInNewContext(ctx);
  return JSON.parse(JSON.stringify(result[0].json));
};
const o = run('Normalizar entrada', {body:{message:' Hola '},headers:{'x-afm-key':'NO_GUARDAR'}});
assert.equal(o.valido,true);assert.equal(o.chatInput,'Hola');assert.equal(o.canal,'WEBHOOK');assert.equal(o.ticket,'AFM-DEMO');assert.equal(o.headers,undefined);
for(const raw of ['', ' ', 42, null, 'a'.repeat(1501)]) assert.equal(run('Normalizar entrada',{body:{message:raw}}).valido,false);
assert.equal(run('Normalizar entrada',{chatInput:'a'.repeat(1500)}).valido,true);
assert.equal(run('Entrada incompleta',{}).accion,'ACLARAR');
const respuesta = {accion:'RESPONDER',respuesta:'Horario de prueba',motivo:'HORARIOS',fuente:'Horarios'};
const trace = [{action:{tool:'consultar_base_afm'},observation:'Fragmento de prueba'}];
assert.equal(run('Validar decision',{output:JSON.stringify(respuesta),intermediateSteps:trace},o).accion,'RESPONDER');
assert.equal(run('Validar decision',{output:JSON.stringify(respuesta)},o).accion,'DERIVAR');
assert.equal(run('Validar decision',{output:'no-json'},o).accion,'ERROR');
const r = run('Validar decision',{output:{accion:'DERIVAR',respuesta:'Consultar ventas',motivo:'STOCK',fuente:''}},o);
const row = run('Preparar ticket',r);
assert.deepEqual(Object.keys(row),['Fecha','Ticket','Canal','Motivo','Estado']);
assert.equal(row.Estado,'PENDIENTE');
assert.equal(run('Error registro',{}).accion,'ERROR');
assert.equal(run('Error agente',{}).accion,'ERROR');
console.log('OK: validaciones de código con datos simulados (sin llamadas externas).');
