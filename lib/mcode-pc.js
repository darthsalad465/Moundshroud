const fs = require('node:fs/promises');
const os = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const exec = promisify(execFile);
const gib = n => (Number(n) / 1073741824).toFixed(1) + ' GiB';
const value = n => n == null || n === '' ? 'unavailable' : String(n).trim();
const list = x => Array.isArray(x) ? x : x ? [x] : [];
const memoryType = { 24: 'DDR3', 26: 'DDR4', 27: 'LPDDR', 28: 'LPDDR2', 29: 'LPDDR3', 30: 'LPDDR4', 34: 'DDR5', 35: 'LPDDR5' };
const cim = [
  '$ErrorActionPreference="SilentlyContinue"',
  '$cpu=Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed',
  '$system=Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model',
  '$board=Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer,Product',
  '$bios=Get-CimInstance Win32_BIOS | Select-Object SMBIOSBIOSVersion',
  '$ram=Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity,ConfiguredClockSpeed,SMBIOSMemoryType',
  '$gpu=Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion',
  '$disks=Get-CimInstance Win32_DiskDrive | Select-Object Model,Size,InterfaceType',
  '$net=Get-CimInstance Win32_NetworkAdapter -Filter "NetEnabled=True" | Select-Object Name,Speed',
  '@{cpu=@($cpu);system=$system;board=$board;bios=$bios;ram=@($ram);gpu=@($gpu);disks=@($disks);net=@($net)} | ConvertTo-Json -Depth 4 -Compress',
].join('; ');

async function query(binary, args, timeout = 4500) {
  try {
    return (await exec(binary, args, { windowsHide: true, timeout, encoding: 'utf8' })).stdout.trim();
  } catch { return ''; }
}

function cpuTimes(cpus) {
  return cpus.reduce((out, cpu) => ({
    idle: out.idle + cpu.times.idle,
    total: out.total + Object.values(cpu.times).reduce((subtotal, time) => subtotal + time, 0),
  }), { idle: 0, total: 0 });
}

function create() {
  let previous = cpuTimes(os.cpus()), inventory;
  return {
    async sample(dir) {
      const cpus = os.cpus(), now = cpuTimes(cpus);
      const elapsed = now.total - previous.total;
      const cpuLoad = elapsed > 0 ? Math.max(0, Math.min(100, Math.round(100 * (1 - (now.idle - previous.idle) / elapsed)))) : null;
      previous = now;
      inventory ||= (process.platform === 'win32'
        ? query('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cim], 7000).then(raw => {
          try { return JSON.parse(raw); } catch { return {}; }
        })
        : Promise.resolve({}));
      const [specs, nvidia, drive] = await Promise.all([
        inventory,
        query('nvidia-smi', ['--query-gpu=name,driver_version,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw', '--format=csv,noheader,nounits']),
        fs.statfs(dir || process.cwd()).catch(() => null),
      ]);
      const gpu = nvidia ? nvidia.split(/\r?\n/).map(line => {
        const [name, driver, load, used, total, temp, watts] = line.split(',').map(s => s.trim());
        const metric = (x, unit) => x && Number.isFinite(Number(x)) ? x + unit : '—';
        return { name, driver, memory: metric(used, '') + '/' + metric(total, ' MiB'), totalMiB: Number(total) || 0,
          reading: metric(load, '%') + '  ·  ' + metric(temp, '°C') + '  ·  ' + metric(watts, ' W') };
      }) : [];
      const detected = new Set(gpu.map(g => g.name.toLowerCase()));
      for (const g of list(specs.gpu)) {
        if (!g.Name || detected.has(g.Name.trim().toLowerCase())) continue;
        gpu.push({ name: value(g.Name), driver: value(g.DriverVersion), totalMiB: 0 });
      }
      const coreCount = list(specs.cpu).reduce((total, item) => total + (Number(item.NumberOfCores) || 0), 0);
      const memory = os.totalmem(), free = os.freemem();
      return {
        at: new Date(), ramGB: memory / 1073741824,
        vramGB: gpu.reduce((total, item) => total + item.totalMiB, 0) / 1024,
        rows: [
          ['CPU', value(cpus[0]?.model) + '  ·  ' + (coreCount ? coreCount + ' cores / ' : '') + cpus.length + ' threads'],
          ['Load', (cpuLoad == null ? 'sampling' : cpuLoad + '% CPU') + '  ·  ' + value(cpus[0]?.speed) + ' MHz reported  ·  ' + gib(process.memoryUsage().rss) + ' mcode'],
          ['Memory', gib(memory - free) + ' / ' + gib(memory) + ' used  ·  ' + gib(free) + ' free'],
          ...gpu.flatMap((g, i) => [[i ? 'GPU ' + (i + 1) : 'GPU', g.name + (g.memory ? '  ·  VRAM ' + g.memory : '')],
            ['Graphics', (g.reading ? g.reading + '  ·  ' : '') + 'driver ' + g.driver]]),
          ...(!gpu.length ? [['GPU', 'Hardware telemetry unavailable']] : []),
          ...(drive ? [['Project disk', gib(drive.bavail * drive.bsize) + ' free / ' + gib(drive.blocks * drive.bsize)]] : []),
          ['OS', os.type() + ' ' + os.release() + '  ·  ' + os.arch() + '  ·  uptime ' + Math.floor(os.uptime() / 3600) + 'h'],
          ...(specs.system ? [['System', value(specs.system.Manufacturer) + ' ' + value(specs.system.Model)]] : []),
          ...(specs.board ? [['Board', value(specs.board.Manufacturer) + ' ' + value(specs.board.Product)]] : []),
          ...(specs.bios ? [['BIOS', value(specs.bios.SMBIOSBIOSVersion)]] : []),
          ...list(specs.ram).map(r => ['RAM module', gib(r.Capacity) + (memoryType[r.SMBIOSMemoryType] ? ' ' + memoryType[r.SMBIOSMemoryType] : '') +
            '  ·  ' + value(r.ConfiguredClockSpeed) + ' MT/s']),
          ...list(specs.disks).map(d => ['Drive', value(d.Model) + '  ·  ' + gib(d.Size) + '  ·  ' + value(d.InterfaceType)]),
          ...list(specs.net).map(n => ['Network', value(n.Name) + (Number(n.Speed) ? '  ·  ' + (Number(n.Speed) / 1e6) + ' Mb/s' : '')]),
        ],
      };
    },
  };
}

module.exports = { create };
