"""bp.py <audio> <out.npz> : Basic Pitch's raw belief in every key and every blow, as one more vote. Runs in its own Python, see setup.sh"""
import sys,numpy as np; from basic_pitch import ICASSP_2022_MODEL_PATH; from basic_pitch.inference import Model,run_inference
o=run_inference(sys.argv[1],Model(ICASSP_2022_MODEL_PATH)); np.savez_compressed(sys.argv[2],note=o['note'],onset=o['onset'])
