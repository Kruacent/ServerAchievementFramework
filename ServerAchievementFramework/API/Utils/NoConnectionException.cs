using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace ServerAchievementFramework.API.Utils
{

	public class NoConnectionException : Exception
	{
		public NoConnectionException() : base("no connection??")
		{

        }
	}
}
