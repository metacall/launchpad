export function Footer() {
  return (
    <footer className="w-full p-6 max-sm:pb-20 sm:pb-0.5 bg-white mt-auto">
      <div className="w-full max-w-7xl mx-auto px-0 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-slate-400">
          &copy; {new Date().getFullYear()} MetaCall Inc. All rights reserved.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6">
          <a
            className="inline-flex items-center max-sm:min-h-11 max-sm:min-w-11 justify-center text-[11px] font-semibold tracking-widest text-gray-600 hover:text-blue-500 hover:underline transition-colors"
            href="https://metacall.io/docs"
          >
            Documentation
          </a>
          <a
            className="inline-flex items-center max-sm:min-h-11 max-sm:min-w-11 justify-center text-[11px] font-semibold tracking-widest text-gray-600 hover:text-blue-500 hover:underline transition-colors"
            href="https://metacall.io/community"
          >
            Community
          </a>
          <a
            className="inline-flex items-center max-sm:min-h-11 max-sm:min-w-11 justify-center text-[11px] font-semibold tracking-widest text-gray-600 hover:text-blue-500 hover:underline transition-colors"
            href="https://github.com/metacall/faas"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
