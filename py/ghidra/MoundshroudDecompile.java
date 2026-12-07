// Ghidra post-script for Moundshroud's reverse engineering lab (run by lib/ghidra.js through analyzeHeadless).
// Arguments: <output.json> [max functions, default 400] [seconds per function, default 30]
// Writes {program, language, compiler, imageBase, total, shown, functions:[{name, entry, size, signature, c, error}]}.
// It only reads the analysed program; nothing is executed.
//@category Moundshroud
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionIterator;

import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;

public class MoundshroudDecompile extends GhidraScript {

    @Override
    public void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 1) {
            printerr("MoundshroudDecompile needs an output file");
            return;
        }
        int max = args.length > 1 ? Integer.parseInt(args[1]) : 400;
        int timeout = args.length > 2 ? Integer.parseInt(args[2]) : 30;

        DecompInterface di = new DecompInterface();
        di.openProgram(currentProgram);

        StringBuilder sb = new StringBuilder(1 << 20);
        sb.append("{\"program\":").append(q(currentProgram.getName()))
          .append(",\"language\":").append(q(currentProgram.getLanguageID().toString()))
          .append(",\"compiler\":").append(q(currentProgram.getCompilerSpec().getCompilerSpecID().toString()))
          .append(",\"imageBase\":").append(q(currentProgram.getImageBase().toString()))
          .append(",\"functions\":[");

        FunctionIterator it = currentProgram.getFunctionManager().getFunctions(true);
        int total = 0, shown = 0;
        while (it.hasNext()) {
            Function f = it.next();
            if (f.isThunk() || f.isExternal()) continue;
            total++;
            if (shown >= max || monitor.isCancelled()) continue;
            DecompileResults r = di.decompileFunction(f, timeout, monitor);
            String code = (r != null && r.decompileCompleted() && r.getDecompiledFunction() != null)
                ? r.getDecompiledFunction().getC() : null;
            if (shown > 0) sb.append(',');
            sb.append("{\"name\":").append(q(f.getName()))
              .append(",\"entry\":").append(q(f.getEntryPoint().toString()))
              .append(",\"size\":").append(f.getBody().getNumAddresses())
              .append(",\"signature\":").append(q(f.getPrototypeString(false, false)))
              .append(",\"c\":").append(code == null ? "null" : q(code))
              .append(",\"error\":").append(code == null ? q(r == null ? "no result" : r.getErrorMessage()) : "null")
              .append('}');
            shown++;
            println("MOUNDSHROUD_PROGRESS " + shown);
        }
        sb.append("],\"total\":").append(total).append(",\"shown\":").append(shown).append('}');
        di.dispose();

        try (Writer w = new OutputStreamWriter(new FileOutputStream(args[0]), StandardCharsets.UTF_8)) {
            w.write(sb.toString());
        }
    }

    private static String q(String s) {
        if (s == null) return "null";
        StringBuilder b = new StringBuilder(s.length() + 16).append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        return b.append('"').toString();
    }
}
