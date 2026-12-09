import argparse,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from host_browser import browser_options,launch_options
class Options(unittest.TestCase):
 def parse(self,*args):return browser_options(argparse.ArgumentParser()).parse_args(args)
 def test_bundled(self):self.assertEqual(launch_options(self.parse('--bundled')),{'headless':True,'channel':'chromium'})
 def test_headed_explicit(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'Brave Browser.exe';p.touch();self.assertEqual(launch_options(self.parse('--browser',str(p),'--headed')),{'headless':False,'executable_path':str(p.resolve())})
 def test_missing(self):
  with self.assertRaises(FileNotFoundError):launch_options(self.parse('--browser','nonexistent-host-browser.exe'))
 def test_directory(self):
  with tempfile.TemporaryDirectory() as d:
   with self.assertRaises(ValueError):launch_options(self.parse('--browser',d))
if __name__=='__main__':unittest.main(verbosity=2)
